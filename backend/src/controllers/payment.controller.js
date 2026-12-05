import { asyncHandler } from '../utils/asyncHandler.js';
import { youcanpayService } from '../services/youcanpay.service.js';
import { successResponse } from '../utils/ApiResponse.js';
import paymentService from '../services/payment.service.js';
import { ApiError } from '../utils/ApiError.js';

export const createStripePaymentIntent = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const intent = await paymentService.createStripePaymentIntent(orderId, req.user.id);
  return successResponse(res, { data: intent, message: 'Payment intent created' });
});

export const createPaypalOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const paypalOrder = await paymentService.createPaypalOrder(orderId, req.user.id);
  return successResponse(res, { data: paypalOrder, message: 'PayPal order created' });
});

export const capturePaypalPayment = asyncHandler(async (req, res) => {
  const { paypalOrderId } = req.body;
  const result = await paymentService.capturePaypalOrder(paypalOrderId, req.user.id);
  return successResponse(res, { data: result, message: 'PayPal payment captured' });
});

export const stripeWebhook = asyncHandler(async (req, res) => {
  // req.body is a raw Buffer (express.raw mounted for this route) and the
  // signature comes from the Stripe-Signature header.
  const signature = req.headers['stripe-signature'];
  await paymentService.handleStripeWebhook(req.body, signature);
  return res.status(200).json({ received: true });
});

export const refundPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const result = await paymentService.refundPayment(orderId, req.user.id, req.user.role);
  return successResponse(res, { data: result, message: 'Payment refunded' });
});

export const createYouCanPayCheckout = asyncHandler(async (req, res) => {
  const { orderId } = req.body || {};
  if (!orderId || typeof orderId !== 'string') throw new ApiError(400, 'orderId is required');
  const data = await youcanpayService.createCheckout(orderId, req.user.id);
  return res.status(200).json(successResponse(data, 'YouCan Pay checkout created'));
});

export const youcanpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-youcanpay-signature'];
  const result = await youcanpayService.handleWebhook(req.body, signature);
  return res.status(200).json({ received: true, ...result });
});

export const refundYouCanPay = asyncHandler(async (req, res) => {
  const { orderId, amount, reason, note } = req.body || {};
  if (!orderId || amount === undefined) throw new ApiError(400, 'orderId and amount are required');
  const result = await youcanpayService.refund(orderId, amount, reason, note);
  return res.status(200).json(successResponse(result.refund, result.duplicate ? 'Refund already processed' : 'Refund created'));
});
