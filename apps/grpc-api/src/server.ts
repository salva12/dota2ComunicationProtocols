import { fileURLToPath } from 'node:url';
import grpc, {
  type GrpcObject,
  type sendUnaryData,
  type ServerUnaryCall,
  type Server,
  type ServiceDefinition
} from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import { ReflectionService } from '@grpc/reflection';
import {
  type BenchmarkScenario,
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  type Hero,
  type HeroBenchmarkService,
  type HeroCatalogService
} from '@dota/core';

function registerHeroCatalog(
  server: Server,
  service: HeroCatalogService,
  benchmarkService: HeroBenchmarkService
): void {
  const protoPath = fileURLToPath(new URL('../../../contracts/protobuf/hero_catalog.proto', import.meta.url));
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: false,
    longs: Number,
    enums: String,
    defaults: true,
    oneofs: true
  });
  const root = grpc.loadPackageDefinition(packageDefinition) as GrpcObject;
  const dota = root['dota'] as GrpcObject;
  const heroes = dota['heroes'] as GrpcObject;
  const version = heroes['v1'] as GrpcObject;
  const catalog = version['HeroCatalog'] as { service: ServiceDefinition };

  server.addService(catalog.service, {
    GetHeroes: (
      _call: ServerUnaryCall<Record<string, never>, Record<string, unknown>>,
      callback: sendUnaryData<Record<string, unknown>>
    ) => {
      void service.getHeroes().then(
        (records) => callback(null, { heroes: records.map(toProtoHero) }),
        (error: unknown) => {
          console.error(JSON.stringify({
            level: 'error',
            event: 'grpc_get_heroes_failed',
            error: error instanceof Error ? error.message : String(error)
          }));
          callback({
            code: grpc.status.INTERNAL,
            details: 'Unable to retrieve the hero catalog.',
            metadata: new grpc.Metadata()
          });
        }
      );
    },
    GetHero: (
      call: ServerUnaryCall<{ id: number }, Record<string, unknown>>,
      callback: sendUnaryData<Record<string, unknown>>
    ) => {
      void service.getHero(call.request.id).then(
        (hero) => {
          if (!hero) {
            callback({
              code: grpc.status.NOT_FOUND,
              details: `Hero ${call.request.id} was not found.`,
              metadata: new grpc.Metadata()
            });
            return;
          }
          callback(null, { hero: toProtoHero(hero) });
        },
        (error: unknown) => {
          console.error(JSON.stringify({
            level: 'error',
            event: 'grpc_get_hero_failed',
            heroId: call.request.id,
            error: error instanceof Error ? error.message : String(error)
          }));
          callback({
            code: grpc.status.INTERNAL,
            details: 'Unable to retrieve the hero.',
            metadata: new grpc.Metadata()
          });
        }
      );
    },
    GetBenchmarkHero: (
      call: ServerUnaryCall<{ id: number; scenario: 'IN_MEMORY' | 'POSTGRES' }, Record<string, unknown>>,
      callback: sendUnaryData<Record<string, unknown>>
    ) => {
      const scenario: BenchmarkScenario | null = call.request.scenario === 'IN_MEMORY' || call.request.scenario === 'POSTGRES'
        ? call.request.scenario
        : null;
      if (!scenario) {
        callback({
          code: grpc.status.INVALID_ARGUMENT,
          details: 'A benchmark scenario (IN_MEMORY or POSTGRES) is required.',
          metadata: new grpc.Metadata()
        });
        return;
      }
      void benchmarkService.getHero(scenario, call.request.id).then(
        (hero) => {
          if (!hero) {
            callback({
              code: grpc.status.NOT_FOUND,
              details: `Hero ${call.request.id} was not found.`,
              metadata: new grpc.Metadata()
            });
            return;
          }
          callback(null, { hero: toProtoHero(hero) });
        },
        (error: unknown) => {
          console.error(JSON.stringify({
            level: 'error',
            event: 'grpc_benchmark_get_hero_failed',
            heroId: call.request.id,
            scenario,
            error: error instanceof Error ? error.message : String(error)
          }));
          callback({
            code: grpc.status.INTERNAL,
            details: 'Unable to retrieve the benchmark hero.',
            metadata: new grpc.Metadata()
          });
        }
      );
    }
  });
  new ReflectionService(packageDefinition).addToServer(server);
}

function toProtoHero(hero: Hero): Record<string, unknown> {
  return {
    ...hero,
    baseStats: hero.baseStats ?? undefined,
    abilities: hero.abilities.map((ability) => ({ ...ability })),
    talents: hero.talents.map((talent) => ({ ...talent })),
    builds: hero.builds.map((build) => ({
      ...build,
      items: build.items.map((item) => ({
        ...item,
        notes: item.notes ?? ''
      }))
    }))
  };
}

export async function startGrpcServer(
  service: HeroCatalogService,
  port = Number(process.env.GRPC_PORT ?? 50051),
  benchmarkService: HeroBenchmarkService = createHeroBenchmarkService(
    createHeroCatalogService(createInMemoryHeroRepository()),
    service
  )
): Promise<Server> {
  const server = new grpc.Server();
  registerHeroCatalog(server, service, benchmarkService);
  await new Promise<void>((resolveBind, reject) => {
    server.bindAsync(`0.0.0.0:${port}`, grpc.ServerCredentials.createInsecure(), (error) => {
      if (error) reject(error);
      else resolveBind();
    });
  });
  return server;
}

