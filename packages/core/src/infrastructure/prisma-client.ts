import { PrismaClient } from '@prisma/client';

export function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.LOG_LEVEL === 'debug' ? ['warn', 'error'] : ['error']
  });
}
