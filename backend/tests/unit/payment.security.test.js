import { jest } from '@jest/globals';
import orderService from '../../src/services/order.service.js';
import paymentService from '../../src/services/payment.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockOrder } from '../helpers/mockData.js';
import Stripe from 'stripe';

const stripeTest = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy');

describe('Payment security & lifecycle', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('updatePaymentStatus', () => {
    it('sets PAID and promotes a PENDING order to PAID', async () => {
      mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', paymentStatus: 'PENDING', status: 'PENDING' }));
      mockPrisma.order.update.mockSetValue(mockOrder({ id: 'o1', paymentStatus: 'PAID', status: 'PAID' }));

      const r = await orderService.updatePaymentStatus('o1', 'PAID');
      const data = mockPrisma.order.update.mock.calls[0][0].data;
      expect(data.paymentStatus).toBe('PAID');
      expect(data.status).toBe('PAID');
      expect(r.paymentStatus).toBe('PAID');
    });

    it('is idempotent: no rewrite when already PAID', async () => {
      mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', paymentStatus: 'PAID' }));
      await orderService.updatePaymentStatus('o1', 'PAID');
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    it('never flips a REFUNDED order back to PAID (late/duplicate webhook)', async () => {
      mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', paymentStatus: 'REFUNDED' }));
      await orderService.updatePaymentStatus('o1', 'PAID');
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    it('rejects invalid status values (400)', async () => {
      mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1' }));
      await expect(orderService.updatePaymentStatus('o1', 'HACKED')).rejects.toHaveProperty('statusCode', 400);
    });

    it('404 for a missing order', async () => {
      mockPrisma.order.findUnique.mockSetValue(null);
      await expect(orderService.updatePaymentStatus('x', 'PAID')).rejects.toHaveProperty('statusCode', 404);
    });
  });

  describe('Stripe webhook signature (real SDK verification)', () => {
    const payloadStr = () => JSON.stringify({
      type: 'payment_intent.succeeded',
      data: { object: { metadata: { orderId: 'o1' } } },
    });
    const sign = (str) => stripeTest.webhooks.generateTestHeaderString({
      payload: str,
      secret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_mock',
    });

    it('processes a validly signed event and marks the order PAID', async () => {
      const spy = jest.spyOn(orderService, 'updatePaymentStatus').mockResolvedValue({});
      const body = payloadStr();
      const res = await paymentService.handleStripeWebhook(Buffer.from(body), sign(body));
      expect(res.received).toBe(true);
      expect(spy).toHaveBeenCalledWith('o1', 'PAID');
    });

    it('rejects a tampered payload (signature mismatch -> 400)', async () => {
      const body = payloadStr();
      const sig = sign(body);
      const tampered = Buffer.from(body.replace('o1', 'o2'));
      await expect(paymentService.handleStripeWebhook(tampered, sig)).rejects.toHaveProperty('statusCode', 400);
    });
  });

  describe('Refund authorization', () => {
    it('blocks a non-owner, non-admin from refunding (403)', async () => {
      mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', userId: 'owner-1', paymentStatus: 'PAID', paymentMethod: 'STRIPE' }));
      await expect(paymentService.refundPayment('o1', 'attacker-9', 'CUSTOMER')).rejects.toHaveProperty('statusCode', 403);
    });
  });

  describe('PayPal capture authorization', () => {
    it('blocks capturing another user\'s order (403)', async () => {
      mockPrisma.order.findFirst.mockSetValue(mockOrder({ id: 'o1', userId: 'owner-1', paypalOrderId: 'PP-1' }));
      await expect(paymentService.capturePaypalOrder('PP-1', 'attacker-9')).rejects.toHaveProperty('statusCode', 403);
    });
  });
});
