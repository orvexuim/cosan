import crypto from 'crypto';
import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create dedicated loggers for request logging to prevent mixing with system errors
const accessLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/access.log'),
      maxsize: 10485760, // 10MB
      maxFiles: 10,
    }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message }) => {
          return `${timestamp} [${level}]: ${message}`;
        })
      ),
    }),
  ],
});

const errorFileLogger = winston.createLogger({
  level: 'error',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/error.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

export const requestLogger = (req, res, next) => {
  // Generate unique request ID and attach to request
  req.id = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
  res.setHeader('X-Request-ID', req.id);

  // Exclude /api/health and any mounting versions from logging to avoid noise in production
  if (req.originalUrl === '/api/health' || req.originalUrl === '/api/v1/health') {
    return next();
  }

  const startTime = process.hrtime();

  res.on('finish', () => {
    const elapsedHrTime = process.hrtime(startTime);
    const elapsedTimeInMs = (elapsedHrTime[0] * 1000 + elapsedHrTime[1] / 1e6).toFixed(2);
    
    // Extract IP behind proxy
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    const logDetails = {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      responseTime: `${elapsedTimeInMs}ms`,
      ip,
      userAgent: req.get('user-agent') || 'Unknown',
    };

    const message = `${req.method} ${req.originalUrl} ${res.statusCode} ${elapsedTimeInMs}ms - IP: ${ip}`;

    // Log all requests to console and access.log
    accessLogger.info(message, logDetails);

    // If there is an error response, log details to error.log
    if (res.statusCode >= 400) {
      errorFileLogger.error(`Request failed with status ${res.statusCode}`, logDetails);
    }
  });

  next();
};

export default requestLogger;
