import {
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  createPrismaClient,
  createPrismaHeroRepository
} from '@dota/core';
import { createGraphqlApp } from './app.js';

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));
const memoryService = createHeroCatalogService(createInMemoryHeroRepository());
const benchmarkService = createHeroBenchmarkService(memoryService, service);
const app = await createGraphqlApp(service, benchmarkService);

try {
  await app.listen({ host: '0.0.0.0', port: Number(process.env.GRAPHQL_PORT ?? 3002) });
} catch (error) {
  app.log.error(error, 'GraphQL API startup failed');
  await prisma.$disconnect();
  process.exitCode = 1;
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().finally(() => prisma.$disconnect());
  });
}
