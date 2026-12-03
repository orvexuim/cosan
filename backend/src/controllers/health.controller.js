import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../config/database.js';
import { redisClient } from '../config/redis.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read package.json version
let appVersion = '1.0.0';
try {
  const packageJsonPath = path.join(__dirname, '../../../package.json');
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  appVersion = packageJson.version || '1.0.0';
} catch (error) {
  // Fallback if read fails
}

export const getHealth = async (req, res) => {
  const healthInfo = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: appVersion,
    services: {
      database: 'down',
      redis: 'down',
    },
    memory: {
      rss: process.memoryUsage().rss,
      heapUsed: process.memoryUsage().heapUsed,
      heapTotal: process.memoryUsage().heapTotal,
    },
  };

  let isDegraded = false;
  let isDown = false;

  // 1. Check Database connection
  try {
    // A simple query to check the database connection
    await prisma.$queryRaw`SELECT 1`;
    healthInfo.services.database = 'ok';
  } catch (error) {
    healthInfo.services.database = 'down';
    isDown = true; // DB is critical
  }

  // 2. Check Redis connection
  try {
    if (redisClient) {
      const pingResult = await redisClient.ping();
      if (pingResult === 'PONG') {
        healthInfo.services.redis = 'ok';
      } else {
        healthInfo.services.redis = 'degraded';
        isDegraded = true;
      }
    } else {
      healthInfo.services.redis = 'down';
      isDegraded = true;
    }
  } catch (error) {
    healthInfo.services.redis = 'down';
    isDegraded = true;
  }

  // Determine overall status
  if (isDown) {
    healthInfo.status = 'down';
    return res.status(503).json(healthInfo);
  } else if (isDegraded) {
    healthInfo.status = 'degraded';
    return res.status(200).json(healthInfo);
  }

  return res.status(200).json(healthInfo);
};
