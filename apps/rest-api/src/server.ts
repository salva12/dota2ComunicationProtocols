import {
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  createPrismaClient,
  createPrismaHeroRepository
} from '@dota/core';
import { createRestApp } from './app.js';

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));
const memoryService = createHeroCatalogService(createInMemoryHeroRepository());
const benchmarkService = createHeroBenchmarkService(memoryService, service);
const app = await createRestApp(service, benchmarkService);
const port = Number(process.env.REST_PORT ?? 3001);

try {
  await app.listen({ host: '0.0.0.0', port });
} catch (error) {
  app.log.error(error, 'REST API startup failed');
  await prisma.$disconnect();
  process.exitCode = 1;
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().finally(() => prisma.$disconnect());
  });
}
