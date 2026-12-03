import { execSync } from 'child_process';
import { logger } from '../src/utils/logger.js';

const runCommand = (command) => {
  try {
    logger.info(`Executing command: ${command}`);
    execSync(command, { stdio: 'inherit' });
    return true;
  } catch (error) {
    logger.error(`Error executing command "${command}":`, error.message);
    return false;
  }
};

const runMigrationAndGeneration = () => {
  logger.info('🚀 Starting Prisma deployment migration and client generation...');

  // 1. Run migrations deploy (non-interactive, safe for production)
  const migrationSuccess = runCommand('npx prisma migrate deploy');
  if (!migrationSuccess) {
    logger.error('❌ Prisma migration deploy failed. Exiting.');
    process.exit(1);
  }

  // 2. Generate Prisma Client
  const generationSuccess = runCommand('npx prisma generate');
  if (!generationSuccess) {
    logger.error('❌ Prisma client generation failed. Exiting.');
    process.exit(1);
  }

  logger.info('✅ Database migration and Prisma client generation completed successfully!');
  process.exit(0);
};

runMigrationAndGeneration();
