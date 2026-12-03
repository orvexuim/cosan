import { jest } from '@jest/globals';
import orderService from '../../src/services/order.service.js';
import cartService from '../../src/services/cart.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockCart, mockCartItem, mockProduct, mockProductVariant, mockAddress, mockOrder } from '../helpers/mockData.js';

describe('Inventory race protection', () => {
  afterEach(() => jest.restoreAllMocks());

  const setup = (decrementCount) => {
    const product = mockProduct({ price: 100 });
    const variant = mockProductVariant({ stock: 10 });
    const item = mockCartItem({ quantity: 2, price: 100, productId: product.id, productVariantId: variant.id, product, variant });
    jest.spyOn(cartService, 'getCart').mockResolvedValue(mockCart({ items: [item] }));
    mockPrisma.product.findUnique.mockSetValue(product);
    mockPrisma.productVariant.findUnique.mockSetValue(variant);
    mockPrisma.address.findUnique.mockSetValue(mockAddress());
    mockPrisma.order.create.mockSetValue(mockOrder());
    mockPrisma.cartItem.deleteMany.mockSetValue({ count: 1 });
    mockPrisma.productVariant.updateMany.mockSetValue({ count: decrementCount });
  };

  it('uses an atomic guarded decrement (stock >= quantity)', async () => {
    setup(1);
    await orderService.createOrder('user-123', { shippingAddressId: 'addr-777', paymentMethod: 'STRIPE' });
    const arg = mockPrisma.productVariant.updateMany.mock.calls[0][0];
    expect(arg.where).toEqual(expect.objectContaining({ stock: { gte: 2 } }));
    expect(arg.data).toEqual({ stock: { decrement: 2 } });
  });

  it('aborts the order when the atomic decrement matches no rows (oversell prevention)', async () => {
    setup(0);
    await expect(orderService.createOrder('user-123', { shippingAddressId: 'addr-777', paymentMethod: 'STRIPE' }))
      .rejects.toHaveProperty('statusCode', 400);
    expect(mockPrisma.order.create).not.toHaveBeenCalled();
  });
});
