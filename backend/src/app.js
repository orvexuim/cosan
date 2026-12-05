import express from 'express';
import { CURRENCY } from './config/currency.js';
import { PAYMENTS } from './config/payments.js';
import { getHealth } from './controllers/health.controller.js';
import helmet from 'helmet';
import cors from 'cors';
import { corsOptions } from './config/cors.js';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import swaggerUi from 'swagger-ui-express';

import config from './config/env.js';
import { logger } from './utils/logger.js';
import { connectDb, disconnectDb } from './config/database.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import { swaggerSpec, generateSwaggerJson } from './utils/swagger.js';
import router from './routes/index.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { startCronJobs } from './jobs/cronJobs.js';
import { requestLogger } from './middleware/requestLogger.js';
import { sanitizeInput } from './middlewares/sanitize.js';
import { issueCsrfToken, csrfProtection } from './middlewares/csrf.js';

const app = express();

// Set security headers
app.use(helmet());

// Enable CORS
app.use(cors(corsOptions));

// Compression middleware
app.use(compression());

// Parse JSON and URL-encoded bodies
// Stripe webhooks need the raw body for signature verification (before JSON parsing)
app.use('/api/v1/payments/stripe/webhook', express.raw({ type: 'application/json' }));
app.use('/api/v1/payments/youcanpay/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Parse cookie headers
app.use(cookieParser());

// Issue CSRF token cookie (double-submit pattern) for all clients
app.use(issueCsrfToken);

// Request logging (using custom Winston production logger)
app.use(requestLogger);

// Data sanitization against NoSQL query injection
app.use(mongoSanitize());

// Data sanitization against stored XSS (replaces deprecated xss-clean)
app.use(sanitizeInput);

// Development-only extra terminal logging
if (config.app.env === 'development') {
  app.use(morgan('dev'));
}

// Rate Limiting
app.use('/api', apiLimiter);

// Swagger Documentation Route
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health Check Endpoint (Direct fallback or custom route)
app.get('/api/health', async (req, res) => {
  res.status(200).json({
    status: 'UP',
    timestamp: new Date().toISOString(),
    environment: config.app.env,
    appName: config.app.name,
  });
});

app.get('/api/health/ready', getHealth);

// CSRF token endpoint (clients fetch this then send X-CSRF-Token header)
// Public store configuration (single authoritative currency)
app.get('/api/v1/store/config', (req, res) => {
  res.status(200).json({ success: true, data: { currency: CURRENCY, payments: PAYMENTS } });
});

app.get('/api/v1/csrf-token', (req, res) => {
  res.status(200).json({ success: true, csrfToken: req.csrfToken });
});

// Enforce CSRF for cookie-authenticated state-changing requests
app.use('/api/v1', csrfProtection);

// Main Route Mounting
app.use('/api/v1', router);

// Handle 404
app.use(notFound);

// Handle Errors
app.use(errorHandler);

// Database initialization
connectDb().then(() => {
  // Generate Swagger JSON file during launch
  try {
    generateSwaggerJson();
  } catch (error) {
    logger.error('Failed to auto-generate swagger.json file', error);
  }
});

const server = app.listen(config.app.port, () => {
  logger.info(`✨ Server running in ${config.app.env} mode on port ${config.app.port}`);
  logger.info(`📖 API Docs available at ${config.app.url}/api/docs`);
  startCronJobs();
});

// Graceful Shutdown
const handleGracefulShutdown = async (signal) => {
  logger.info(`⚠️ Received ${signal}. Initiating graceful shutdown...`);
  
  server.close(async () => {
    logger.info('🛑 Express server stopped accepting new requests.');
    await disconnectDb();
    logger.info('👋 Graceful shutdown complete. Exiting process.');
    process.exit(0);
  });

  // Force close after 10s timeout
  setTimeout(() => {
    logger.error('❌ Shutdown timed out! Forcing exit.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

export default app;
