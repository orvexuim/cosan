import { jest } from '@jest/globals';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import orderService from '../../src/services/order.service.js';
import paymentService, { computeStripeCharge } from '../../src/services/payment.service.js';
import cartService from '../../src/services/cart.service.js';
import { orderRepository } from '../../src/repositories/order.repository.js';
import mockPrisma from '../helpers/mockDb.js';
import { D, round2 } from '../../src/utils/money.js';
import { mockCart, mockCartItem, mockProduct, mockProductVariant, mockAddress, mockOrder } from '../helpers/mockData.js';
import { ProductService } from '../../src/services/product.service.js';
import { ProductRepository } from '../../src/repositories/product.repository.js';

describe('Money precision (Decimal, MAD)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rounds half-up to 2dp and stays exact (no binary float drift)', () => {
    expect(round2('120.005').toString()).toBe('120.01');
    expect(round2('0.1').add(round2('0.2')).toString()).toBe('0.3');
    expect(round2('10.999').toString()).toBe('11');
  });

  const setupOrder = () => {
    const product = mockProduct({ price: 120 });
    const variant = mockProductVariant({ stock: 10 });
    const item = mockCartItem({ quantity: 2, price: 120, productId: product.id, productVariantId: variant.id, product, variant });
    jest.spyOn(cartService, 'getCart').mockResolvedValue(mockCart({ items: [item] }));
    mockPrisma.product.findUnique.mockSetValue(product);
    mockPrisma.productVariant.findUnique.mockSetValue(variant);
    mockPrisma.address.findUnique.mockSetValue(mockAddress());
    mockPrisma.order.create.mockSetValue(mockOrder());
    mockPrisma.cartItem.deleteMany.mockSetValue({ count: 1 });
    mockPrisma.productVariant.updateMany.mockSetValue({ count: 1 });
  };

  it('computes order totals with Decimal and snapshots MAD, ignoring client currency/prices', async () => {
    setupOrder();
    await orderService.createOrder('user-1', {
      shippingAddressId: 'addr-1', paymentMethod: 'CASH_ON_DELIVERY',
      currency: 'USD', totalAmount: 0.01, items: [{ price: 0.01, quantity: 1 }],
    });
    const data = mockPrisma.order.create.mock.calls[0][0].data;
    expect(data.currency).toBe('MAD');                 // client USD ignored
    expect(data.subtotal.toString()).toBe('240');      // 120 x 2
    expect(data.taxAmount.toString()).toBe('24');      // 10%
    expect(data.shippingCost.toString()).toBe('15');   // <=300
    expect(data.totalAmount.toString()).toBe('279');   // server-computed
    expect(data.items.create[0].price.toString()).toBe('120');
  });
});

describe('Payment currency safety', () => {
  afterEach(() => jest.restoreAllMocks());

  it('builds Stripe amount from the order currency (no USD hardcode)', () => {
    expect(computeStripeCharge({ currency: 'USD', totalAmount: D('100.50') }))
      .toEqual({ amountInCents: 10050, currency: 'usd' });
  });

  it('rejects MAD for Stripe instead of silently converting', () => {
    expect(() => computeStripeCharge({ currency: 'MAD', totalAmount: D('279') })).toThrow(/MAD/);
  });

  it('PayPal preparation returns the order currency and is flagged mock', async () => {
    const order = mockOrder({ id: 'o1', userId: 'u1', currency: 'MAD', totalAmount: D('279'), paymentStatus: 'PENDING' });
    jest.spyOn(orderRepository, 'findById').mockResolvedValue(order);
    mockPrisma.order.update.mockSetValue(order);
    const r = await paymentService.createPaypalOrder('o1', 'u1');
    expect(r.currency).toBe('MAD');
    expect(r.mock).toBe(true);
  });
});

describe('Frontend currency formatting (real ui.js)', () => {
  it('formats amounts as DH/MAD consistently (no $)', () => {
    const code = fs.readFileSync(path.resolve(process.cwd(), '../frontend/assets/js/ui.js'), 'utf8');
    const sandbox = {
      window: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({}) },
      fetch: () => Promise.reject(new Error('offline')), Intl, console, setTimeout, encodeURIComponent,
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    const s = sandbox.COSMAN_UI.money('120');
    expect(s).toContain('DH');
    expect(s).toContain('120.00');
    expect(s).not.toContain('$');
  });
});

describe('Product price persistence (Decimal)', () => {
  afterEach(() => jest.restoreAllMocks());
  it('normalizes price to Decimal(2dp) with HALF_UP on create', async () => {
    jest.spyOn(ProductRepository, 'findBySlug').mockResolvedValue(null);
    const createSpy = jest.spyOn(ProductRepository, 'create').mockResolvedValue({});
    await ProductService.create({ name: 'Decimal Shoe', description: 'x'.repeat(10), price: 99.995, sku: 'DEC-1', mainImage: 'https://x/y.jpg', images: ['https://x/z.jpg'], variants: [] });
    const arg = createSpy.mock.calls[0][0];
    expect(arg.price.toString()).toBe('100'); // 99.995 -> 100.00 HALF_UP
  });
});
