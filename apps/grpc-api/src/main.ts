import { createHeroCatalogService, createPrismaClient, createPrismaHeroRepository } from '@dota/core';
import { startGrpcServer } from './server.js';

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));

try {
  const server = await startGrpcServer(service);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      server.tryShutdown(() => void prisma.$disconnect());
    });
  }
} catch (error) {
  console.error(JSON.stringify({
    level: 'fatal',
    event: 'grpc_startup_failed',
    error: error instanceof Error ? error.message : String(error)
  }));
  await prisma.$disconnect();
  process.exitCode = 1;
}
