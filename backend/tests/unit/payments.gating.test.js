import { jest } from '@jest/globals';
import { PAYMENTS, isPaymentEnabled } from '../../src/config/payments.js';
import paymentService from '../../src/services/payment.service.js';
import { youcanpayService } from '../../src/services/youcanpay.service.js';
import orderService from '../../src/services/order.service.js';
import cartService from '../../src/services/cart.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockCart, mockCartItem, mockProduct, mockProductVariant, mockAddress, mockOrder } from '../helpers/mockData.js';

describe('Payment enablement (COD-only launch)', () => {
  beforeEach(() => { process.env.PAYMENT_STRIPE_ENABLED = 'false'; process.env.PAYMENT_PAYPAL_ENABLED = 'false'; process.env.PAYMENT_YOUCANPAY_ENABLED = 'false'; });
  afterEach(() => { process.env.PAYMENT_STRIPE_ENABLED = 'true'; process.env.PAYMENT_PAYPAL_ENABLED = 'true'; process.env.PAYMENT_YOUCANPAY_ENABLED = 'true'; jest.restoreAllMocks(); });

  it('COD enabled; online providers disabled by default', () => {
    expect(PAYMENTS.CASH_ON_DELIVERY).toBe(true);
    expect(isPaymentEnabled('STRIPE')).toBe(false);
    expect(isPaymentEnabled('PAYPAL')).toBe(false);
    expect(isPaymentEnabled('YOUCANPAY')).toBe(false);
  });

  it('rejects Stripe intent when disabled', async () => {
    await expect(paymentService.createStripePaymentIntent('o1', 'u1')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('rejects PayPal when disabled', async () => {
    await expect(paymentService.createPaypalOrder('o1', 'u1')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('rejects YouCan Pay checkout when disabled', async () => {
    await expect(youcanpayService.createCheckout('o1', 'u1')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('order creation rejects a disabled method', async () => {
    await expect(orderService.createOrder('u1', { shippingAddressId: 'a1', paymentMethod: 'YOUCANPAY' })).rejects.toMatchObject({ statusCode: 400 });
  });
  it('COD order succeeds, stays PENDING and MAD', async () => {
    const product = mockProduct({ price: 100 });
    const variant = mockProductVariant({ stock: 10 });
    const item = mockCartItem({ quantity: 1, price: 100, productId: product.id, productVariantId: variant.id, product, variant });
    jest.spyOn(cartService, 'getCart').mockResolvedValue(mockCart({ items: [item] }));
    mockPrisma.product.findUnique.mockSetValue(product);
    mockPrisma.productVariant.findUnique.mockSetValue(variant);
    mockPrisma.address.findUnique.mockSetValue(mockAddress());
    mockPrisma.order.create.mockSetValue(mockOrder({ paymentStatus: 'PENDING' }));
    mockPrisma.cartItem.deleteMany.mockSetValue({ count: 1 });
    mockPrisma.productVariant.updateMany.mockSetValue({ count: 1 });
    await orderService.createOrder('u1', { shippingAddressId: 'a1', paymentMethod: 'CASH_ON_DELIVERY' });
    const data = mockPrisma.order.create.mock.calls[0][0].data;
    expect(data.paymentMethod).toBe('CASH_ON_DELIVERY');
    expect(data.paymentStatus).toBe('PENDING');
    expect(data.currency).toBe('MAD');
  });
});
