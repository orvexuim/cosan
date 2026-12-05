import { jest } from '@jest/globals';

// Build a default chainable implementation for a delegate method.
// Returns a Promise resolving to the stored mock value (or null), with
// chainable helpers attached so Prisma-style chaining works.
const buildDefaultImpl = (delegate, key) => {
  return function defaultImpl() {
    const val = delegate[key]._mockValue;
    const promise = Promise.resolve(val !== undefined ? val : null);
    promise.include = function () { return this; };
    promise.select = function () { return this; };
    promise.where = function () { return this; };
    promise.orderBy = function () { return this; };
    promise.take = function () { return this; };
    promise.skip = function () { return this; };
    return promise;
  };
};

const createMockDelegate = () => {
  const delegate = {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    count: jest.fn(),
    aggregate: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
  };

  Object.keys(delegate).forEach((key) => {
    delegate[key].__defaultImpl = buildDefaultImpl(delegate, key);
    delegate[key].mockImplementation(delegate[key].__defaultImpl);

    delegate[key].mockSetValue = (val) => {
      delegate[key]._mockValue = val;
      delegate[key].mockImplementation(() => {
        const promise = Promise.resolve(val);
        promise.include = function () { return this; };
        promise.select = function () { return this; };
        promise.where = function () { return this; };
        promise.orderBy = function () { return this; };
        promise.take = function () { return this; };
        promise.skip = function () { return this; };
        return promise;
      });
    };
  });

  return delegate;
};

const delegates = [
  'user', 'address', 'category', 'collection', 'product', 'productCollection',
  'productVariant', 'cart', 'cartItem', 'wishlist', 'order', 'orderItem',
  'review', 'coupon', 'notification', 'auditLog', 'webhookEvent', 'refund',
];

export const mockPrisma = {
  $transaction: jest.fn(async (cb) => {
    if (typeof cb === 'function') return cb(mockPrisma);
    return cb;
  }),
  $on: jest.fn(),
  $queryRaw: jest.fn().mockResolvedValue([]),
  $connect: jest.fn().mockResolvedValue(),
  $disconnect: jest.fn().mockResolvedValue(),
};

delegates.forEach((name) => {
  mockPrisma[name] = createMockDelegate();
});

// Reset every delegate method back to its default (null-resolving) impl and
// clear any lingering mock values so values never leak between tests.
export const resetMockValues = () => {
  delegates.forEach((name) => {
    const delegate = mockPrisma[name];
    Object.keys(delegate).forEach((key) => {
      const fn = delegate[key];
      if (typeof fn === 'function' && fn.__defaultImpl) {
        delete fn._mockValue;
        fn.mockReset();
        fn.mockImplementation(fn.__defaultImpl);
      }
    });
  });
  mockPrisma.$transaction.mockReset();
  mockPrisma.$transaction.mockImplementation(async (cb) => {
    if (typeof cb === 'function') return cb(mockPrisma);
    return cb;
  });
};

export default mockPrisma;
