import { jest } from '@jest/globals';
import orderService from '../../src/services/order.service.js';
import paymentService from '../../src/services/payment.service.js';
import cartService from '../../src/services/cart.service.js';
import mockPrisma from '../helpers/mockDb.js';
import {
  mockOrder, mockCart, mockCartItem, mockProduct, mockProductVariant, mockAddress,
} from '../helpers/mockData.js';

describe('Security: IDOR / price manipulation / payment state', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('blocks IDOR: a customer cannot view another user\'s order (403)', async () => {
    mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', userId: 'owner-1' }));
    await expect(orderService.getOrderById('o1', 'attacker-9', 'CUSTOMER'))
      .rejects.toHaveProperty('statusCode', 403);
  });

  it('allows an admin to view any order', async () => {
    mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o1', userId: 'owner-1' }));
    const o = await orderService.getOrderById('o1', 'admin-1', 'ADMIN');
    expect(o.id).toBe('o1');
  });

  it('ignores client-supplied prices and computes totals server-side', async () => {
    const product = mockProduct({ price: 249.99 });
    const variant = mockProductVariant({ stock: 50 });
    const item = mockCartItem({ price: 249.99, quantity: 1, productId: product.id, productVariantId: variant.id, product, variant });

    jest.spyOn(cartService, 'getCart').mockResolvedValue(mockCart({ items: [item] }));
    mockPrisma.product.findUnique.mockSetValue(product);
    mockPrisma.productVariant.findUnique.mockSetValue(variant);
    mockPrisma.address.findUnique.mockSetValue(mockAddress());
    mockPrisma.order.create.mockSetValue(mockOrder());
    mockPrisma.productVariant.updateMany.mockSetValue({ count: 1 });
    mockPrisma.cartItem.deleteMany.mockSetValue({ count: 1 });

    // Attacker tries to force a tiny price/total through the request body.
    await orderService.createOrder('user-123', {
      shippingAddressId: 'addr-777',
      paymentMethod: 'STRIPE',
      price: 0.01,
      totalAmount: 0.01,
      subtotal: 0.01,
    });

    const data = mockPrisma.order.create.mock.calls[0][0].data;
    // subtotal 249.99, shipping 15 (<=300), tax 10% => 289.99 ; client values ignored
    expect(Number(data.subtotal)).toBeCloseTo(249.99, 2);
    expect(Number(data.totalAmount)).toBeCloseTo(289.99, 2);
    expect(Number(data.totalAmount)).not.toBeCloseTo(0.01, 2);
  });

  it('rejects payment on an already-paid order (400)', async () => {
    mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o2', userId: 'user-123', paymentStatus: 'PAID' }));
    await expect(paymentService.createStripePaymentIntent('o2', 'user-123'))
      .rejects.toHaveProperty('statusCode', 400);
  });

  it('rejects payment for another user\'s order (403)', async () => {
    mockPrisma.order.findUnique.mockSetValue(mockOrder({ id: 'o3', userId: 'owner-1', paymentStatus: 'PENDING' }));
    await expect(paymentService.createStripePaymentIntent('o3', 'attacker-9'))
      .rejects.toHaveProperty('statusCode', 403);
  });
});
