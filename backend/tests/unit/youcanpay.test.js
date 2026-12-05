import { jest } from '@jest/globals';
import crypto from 'crypto';
import { youcanpayService } from '../../src/services/youcanpay.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockOrder } from '../helpers/mockData.js';
import { D } from '../../src/utils/money.js';

const PRI = process.env.YOUCANPAY_PRIVATE_KEY;
const sign = (raw) => crypto.createHmac('sha256', PRI).update(raw).digest('hex');
const paidOrder = (over = {}) => mockOrder({ id: 'o1', userId: 'u1', currency: 'MAD', totalAmount: D('100.00'), paymentStatus: 'PENDING', paymentMethod: 'YOUCANPAY', ...over });

afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

describe('YouCan Pay signature verification', () => {
  it('accepts a correct HMAC-SHA256 signature over the raw body', () => {
    const raw = JSON.stringify({ id: 'evt_1' });
    expect(youcanpayService.verifySignature(Buffer.from(raw), sign(raw))).toBe(true);
  });
  it('rejects a tampered body / bad signature', () => {
    const raw = JSON.stringify({ id: 'evt_1' });
    expect(youcanpayService.verifySignature(Buffer.from(raw + ' '), sign(raw))).toBe(false);
    expect(youcanpayService.verifySignature(Buffer.from(raw), 'deadbeef')).toBe(false);
  });
});

describe('YouCan Pay createCheckout', () => {
  it('rejects paying another customer order (403)', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder({ userId: 'someone-else' }));
    await expect(youcanpayService.createCheckout('o1', 'u1')).rejects.toHaveProperty('statusCode', 403);
  });
  it('requires MAD order currency', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder({ currency: 'USD' }));
    await expect(youcanpayService.createCheckout('o1', 'u1')).rejects.toHaveProperty('statusCode', 400);
  });
  it('creates a token using backend amount (minor units) and stores provider ref', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder());
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ token: { id: 'tok_1' } }) });
    const r = await youcanpayService.createCheckout('o1', 'u1');
    expect(r.tokenId).toBe('tok_1');
    const body = global.fetch.mock.calls[0][1].body;
    expect(body).toContain('amount=10000');
    expect(body).toContain('currency=MAD');
    expect(mockPrisma.order.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ paymentProviderRef: 'tok_1' }) }));
  });
});

describe('YouCan Pay webhook handling', () => {
  const evt = (over = {}) => ({ id: 'evt_1', event_name: 'transaction.paid', payload: { transaction: { id: 'txn_1', amount: '10000', currency: 'MAD', order_id: 'o1', ...over } } });

  it('rejects an invalid signature (401)', async () => {
    await expect(youcanpayService.handleWebhook(Buffer.from('{}'), 'bad')).rejects.toHaveProperty('statusCode', 401);
  });
  it('marks the order PAID on a verified transaction.paid with matching amount/currency', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder());
    const raw = JSON.stringify(evt());
    const r = await youcanpayService.handleWebhook(Buffer.from(raw), sign(raw));
    expect(r.ok).toBe(true);
    expect(mockPrisma.order.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ paymentStatus: 'PAID' }) }));
  });
  it('is idempotent on a duplicate event id (P2002)', async () => {
    mockPrisma.webhookEvent.create.mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));
    const raw = JSON.stringify(evt());
    const r = await youcanpayService.handleWebhook(Buffer.from(raw), sign(raw));
    expect(r.duplicate).toBe(true);
    expect(mockPrisma.order.update).not.toHaveBeenCalled();
  });
  it('rejects an amount mismatch (400)', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder());
    const raw = JSON.stringify(evt({ amount: '9999' }));
    await expect(youcanpayService.handleWebhook(Buffer.from(raw), sign(raw))).rejects.toHaveProperty('statusCode', 400);
  });
  it('rejects a currency mismatch (400)', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder());
    const raw = JSON.stringify(evt({ currency: 'USD' }));
    await expect(youcanpayService.handleWebhook(Buffer.from(raw), sign(raw))).rejects.toHaveProperty('statusCode', 400);
  });
  it('ignores non-paid events (failed cannot be treated as success)', async () => {
    mockPrisma.order.findUnique.mockSetValue(paidOrder());
    const raw = JSON.stringify({ id: 'evt_f', event_name: 'transaction.failed', payload: { transaction: { order_id: 'o1' } } });
    const r = await youcanpayService.handleWebhook(Buffer.from(raw), sign(raw));
    expect(r.ignored).toBe(true);
    expect(mockPrisma.order.update).not.toHaveBeenCalled();
  });
});

describe('YouCan Pay refunds', () => {
  const paid = () => paidOrder({ paymentStatus: 'PAID', paymentTransactionId: 'txn_1' });
  it('rejects a refund above the order total (400)', async () => {
    mockPrisma.order.findUnique.mockSetValue(paid());
    await expect(youcanpayService.refund('o1', D('200.00'))).rejects.toHaveProperty('statusCode', 400);
  });
  it('creates a refund and marks the order REFUNDED on a full refund', async () => {
    mockPrisma.order.findUnique.mockSetValue(paid());
    mockPrisma.refund.findUnique.mockSetValue(null);
    mockPrisma.refund.upsert.mockResolvedValue({ id: 're_1', status: 'succeeded' });
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 're_1', status: 'succeeded' }) });
    const r = await youcanpayService.refund('o1', D('100.00'), 'requested-by-customer');
    expect(r.duplicate).toBe(false);
    expect(mockPrisma.order.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ paymentStatus: 'REFUNDED' }) }));
  });
});
