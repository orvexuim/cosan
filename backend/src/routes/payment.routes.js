import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.js';
import { createStripePaymentIntent, createPaypalOrder, capturePaypalPayment, stripeWebhook, refundPayment, createYouCanPayCheckout, youcanpayWebhook, refundYouCanPay } from '../controllers/payment.controller.js';

const router = Router();

// Webhook routes (no auth, raw body)
router.post('/stripe/webhook', stripeWebhook);
router.post('/youcanpay/webhook', youcanpayWebhook);

// Authenticated routes
router.use(authenticate);
router.post('/stripe/intent', createStripePaymentIntent);
router.post('/paypal/create', createPaypalOrder);
router.post('/paypal/capture', capturePaypalPayment);
router.post('/youcanpay/checkout', createYouCanPayCheckout);
router.post('/youcanpay/refund', authorize('ADMIN'), refundYouCanPay);
router.post('/refund', authorize('ADMIN'), refundPayment);

export default router;
