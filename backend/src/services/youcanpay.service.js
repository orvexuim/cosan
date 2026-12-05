import crypto from 'crypto';
import { prisma } from '../config/database.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { CURRENCY } from '../config/currency.js';
import { isPaymentEnabled } from '../config/payments.js';
import { D } from '../utils/money.js';

const BASE = process.env.YOUCANPAY_BASE_URL || 'https://youcanpay.com';
const PUB = process.env.YOUCANPAY_PUBLIC_KEY || '';
const PRI = process.env.YOUCANPAY_PRIVATE_KEY || '';
const SUCCESS_URL = process.env.YOUCANPAY_SUCCESS_URL || '';
const ERROR_URL = process.env.YOUCANPAY_ERROR_URL || '';

const basicAuth = (key) => 'Basic ' + Buffer.from(key + ':').toString('base64');
const minorUnits = (v) => D(v).mul(100).round().toNumber();
const isConfigured = () => Boolean(PUB && PRI);

export const youcanpayService = {
  isConfigured,

  /** Verify X-YOUCANPAY-SIGNATURE: HMAC-SHA256 hex of the raw body, keyed with the private key. */
  verifySignature(rawBody, signature) {
    if (!PRI || !signature) return false;
    const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''));
    const expected = crypto.createHmac('sha256', PRI).update(body).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  },

  /** Create a hosted payment token for an order (server-side; private key never leaves server). */
  async createCheckout(orderId, userId) {
    if (!isPaymentEnabled('YOUCANPAY')) throw new ApiError(403, 'YouCan Pay payments are disabled');
    if (!isConfigured()) throw new ApiError(503, 'YouCan Pay is not configured');
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, 'Order not found');
    if (order.userId !== userId) throw new ApiError(403, 'Unauthorized to pay for this order');
    if (order.paymentStatus === 'PAID') throw new ApiError(400, 'Order is already paid');
    if (order.currency !== CURRENCY.code) throw new ApiError(400, `Order currency must be ${CURRENCY.code}`);

    const amount = minorUnits(order.totalAmount);
    if (!Number.isInteger(amount) || amount <= 0) throw new ApiError(400, 'Invalid order amount');

    const form = new URLSearchParams({
      amount: String(amount),
      currency: CURRENCY.code,
      pri_key: PRI,
      order_id: order.id,
      success_url: SUCCESS_URL,
      error_url: ERROR_URL,
    });

    let json;
    try {
      const res = await fetch(`${BASE}/api/tokenize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: form.toString(),
      });
      json = await res.json().catch(() => ({}));
      if (!res.ok || !json.token || !json.token.id) {
        logger.error({ status: res.status }, 'YouCan Pay tokenize failed');
        throw new ApiError(502, 'Payment provider error');
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      logger.error({ err: e.message }, 'YouCan Pay tokenize network error');
      throw new ApiError(502, 'Payment provider unreachable');
    }

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentMethod: 'YOUCANPAY', paymentProviderRef: json.token.id },
    });

    return { tokenId: json.token.id, publicKey: PUB, amount: order.totalAmount.toString(), currency: CURRENCY.code };
  },

  /** Handle a signed webhook idempotently and transaction-safely. */
  async handleWebhook(rawBody, signature) {
    if (!isPaymentEnabled('YOUCANPAY')) throw new ApiError(403, 'YouCan Pay payments are disabled');
    if (!isConfigured()) throw new ApiError(503, 'YouCan Pay is not configured');
    if (!this.verifySignature(rawBody, signature)) throw new ApiError(401, 'Invalid signature');

    let event;
    try { event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)); }
    catch { throw new ApiError(400, 'Invalid payload'); }

    const eventId = event.id || event.event_id;
    const eventName = event.event_name || event.type;
    if (!eventId) throw new ApiError(400, 'Missing event id');

    const payloadHash = crypto.createHash('sha256').update(JSON.stringify(event.payload || {})).digest('hex');

    // Idempotency: unique (provider, eventId). Duplicate => no-op.
    try {
      await prisma.webhookEvent.create({ data: { provider: 'YOUCANPAY', eventId, type: String(eventName || 'unknown'), payloadHash } });
    } catch (e) {
      if (e && e.code === 'P2002') return { duplicate: true };
      throw e;
    }

    if (eventName !== 'transaction.paid') return { ignored: true };

    const txn = (event.payload && event.payload.transaction) || {};
    const orderId = txn.order_id;
    if (!orderId) return { ignored: true };

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, 'Order not found for webhook');

    const expectedMinor = minorUnits(order.totalAmount);
    if (String(txn.currency || '').toUpperCase() !== CURRENCY.code || String(order.currency) !== CURRENCY.code) {
      throw new ApiError(400, 'Currency mismatch');
    }
    if (D(txn.amount).toNumber() !== expectedMinor) throw new ApiError(400, 'Amount mismatch');
    if (order.paymentStatus === 'PAID') return { duplicate: true };

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'PAID', status: 'PAID', paymentTransactionId: txn.id || null },
      });
      await tx.webhookEvent.update({
        where: { provider_eventId: { provider: 'YOUCANPAY', eventId } },
        data: { orderId: order.id },
      }).catch(() => {});
    });

    return { ok: true, orderId: order.id };
  },

  /** Admin refund via YouCan Pay API (idempotent on a deterministic reference). */
  async refund(orderId, amount, reason = 'requested-by-customer', note) {
    if (!isPaymentEnabled('YOUCANPAY')) throw new ApiError(403, 'YouCan Pay payments are disabled');
    if (!isConfigured()) throw new ApiError(503, 'YouCan Pay is not configured');
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, 'Order not found');
    if (order.paymentMethod !== 'YOUCANPAY' || order.paymentStatus !== 'PAID' || !order.paymentTransactionId) {
      throw new ApiError(400, 'Order is not a paid YouCan Pay order');
    }
    const refundAmount = D(amount);
    if (refundAmount.lte(0) || refundAmount.gt(order.totalAmount)) throw new ApiError(400, 'Invalid refund amount');

    const reference = `ycp_refund_${order.id}_${refundAmount.toFixed(2)}`;
    const existing = await prisma.refund.findUnique({ where: { reference } });
    if (existing && existing.status !== 'failed') return { refund: existing, duplicate: true };

    const form = new URLSearchParams({
      transaction_id: order.paymentTransactionId,
      amount: String(minorUnits(refundAmount)),
      reason,
      ...(note ? { note } : {}),
    });

    let json;
    try {
      const res = await fetch(`${BASE}/api/v2/refunds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', Authorization: basicAuth(PRI) },
        body: form.toString(),
      });
      json = await res.json().catch(() => ({}));
      if (!res.ok || !json.id) {
        logger.error({ status: res.status }, 'YouCan Pay refund failed');
        throw new ApiError(502, 'Refund provider error');
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(502, 'Refund provider unreachable');
    }

    const status = json.status || 'pending';
    const refund = await prisma.refund.upsert({
      where: { reference },
      create: { orderId: order.id, provider: 'YOUCANPAY', providerRef: json.id, reference, amount: refundAmount, currency: CURRENCY.code, status, reason, note },
      update: { providerRef: json.id, status, updatedAt: new Date() },
    });

    if (status === 'succeeded' && refundAmount.eq(order.totalAmount)) {
      await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'REFUNDED', status: 'REFUNDED' } });
    }
    return { refund, duplicate: false };
  },
};

export default youcanpayService;
