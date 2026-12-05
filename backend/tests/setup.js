import { jest } from '@jest/globals';
import { Decimal as mockDecimal } from '@prisma/client/runtime/library';
import mockPrisma, { resetMockValues } from './helpers/mockDb.js';
process.env.YOUCANPAY_PUBLIC_KEY='pub_test_key';
process.env.YOUCANPAY_PRIVATE_KEY='pri_test_secret';
process.env.YOUCANPAY_BASE_URL='https://youcanpay.test';
process.env.PAYMENT_COD_ENABLED='true';
process.env.PAYMENT_STRIPE_ENABLED='true';
process.env.PAYMENT_PAYPAL_ENABLED='true';
process.env.PAYMENT_YOUCANPAY_ENABLED='true';

// Set NODE_ENV
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'supersecretjwtfortestingcosmanluxurybrand';
process.env.JWT_REFRESH_SECRET = 'refreshsupersecretjwtfortestingcosmanluxurybrand';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/cosman_test';
process.env.REDIS_URL = 'redis://localhost:6379/1';
process.env.PORT = '5001';
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-key';
process.env.CLOUDINARY_API_SECRET = 'test-secret';
process.env.SMTP_HOST = 'smtp.test.local';
process.env.SMTP_PORT = '587';
process.env.SMTP_USER = 'test@cosman.com';
process.env.SMTP_PASS = 'test-pass';
process.env.STRIPE_SECRET_KEY = 'sk_test_mock';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_mock';
process.env.PAYPAL_CLIENT_ID = 'paypal-test-id';
process.env.PAYPAL_CLIENT_SECRET = 'paypal-test-secret';
process.env.PAYPAL_MODE = 'sandbox';
process.env.APP_URL = 'http://localhost:5001';


// Mock Modules
jest.mock('@prisma/client', () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => mockPrisma),
    Prisma: { Decimal: mockDecimal }
  };
});

// Mock Redis Client
jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => {
    return {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      setex: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      flushall: jest.fn().mockResolvedValue('OK'),
      quit: jest.fn().mockResolvedValue('OK'),
      on: jest.fn(),
    };
  });
});

jest.mock('redis', () => {
  const mockRedisClient = {
    connect: jest.fn().mockResolvedValue(null),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    quit: jest.fn().mockResolvedValue('OK'),
    on: jest.fn(),
  };
  return {
    createClient: jest.fn().mockReturnValue(mockRedisClient)
  };
});

// Mock Nodemailer
jest.mock('nodemailer', () => {
  return {
    createTransport: jest.fn().mockReturnValue({
      sendMail: jest.fn().mockResolvedValue({ messageId: 'mock-email-id-123' })
    })
  };
});

// Mock Cloudinary
jest.mock('cloudinary', () => {
  return {
    v2: {
      config: jest.fn(),
      uploader: {
        upload: jest.fn().mockResolvedValue({
          secure_url: 'https://cloudinary.com/mock-upload.jpg',
          public_id: 'mock-public-id-789'
        }),
        destroy: jest.fn().mockResolvedValue({ result: 'ok' })
      }
    }
  };
});

// Mock Stripe
jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => {
    return {
      paymentIntents: {
        create: jest.fn().mockResolvedValue({
          id: 'pi_mock_stripe_123',
          client_secret: 'pi_mock_stripe_123_secret'
        }),
        retrieve: jest.fn().mockResolvedValue({
          id: 'pi_mock_stripe_123',
          status: 'succeeded'
        })
      },
      refunds: {
        create: jest.fn().mockResolvedValue({ id: 're_mock_123' })
      },
      webhooks: {
        constructEvent: jest.fn((payload, signature) => {
          if (signature === 'valid-signature') {
            return JSON.parse(Buffer.isBuffer(payload) ? payload.toString() : payload);
          }
          throw new Error('No signatures found matching the expected signature');
        })
      }
    };
  });
});

beforeEach(() => {
  resetMockValues();
  jest.clearAllMocks();
});
