import { createHeroCatalogService, createPrismaClient, createPrismaHeroRepository } from '@dota/core';
import { createPlaygroundRelay } from './playground-relay.js';
import { startGrpcServer } from './server.js';

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));
let relay: Awaited<ReturnType<typeof createPlaygroundRelay>> | undefined;
let server: Awaited<ReturnType<typeof startGrpcServer>> | undefined;

try {
  server = await startGrpcServer(service);
  relay = await createPlaygroundRelay();
  await relay.listen({
    host: '0.0.0.0',
    port: Number(process.env.GRPC_PLAYGROUND_PORT ?? 50052)
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      void relay?.close().then(() => {
        server?.tryShutdown(() => void prisma.$disconnect());
      });
    });
  }
} catch (error) {
  console.error(JSON.stringify({
    level: 'fatal',
    event: 'grpc_startup_failed',
    error: error instanceof Error ? error.message : String(error)
  }));
  await relay?.close();
  if (server) {
    await new Promise<void>((resolveShutdown) => server?.tryShutdown(() => resolveShutdown()));
  }
  await prisma.$disconnect();
  process.exitCode = 1;
}
