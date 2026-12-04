import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import grpc from '@grpc/grpc-js';
import protoLoader, { type ServiceDefinition as ProtoServiceDefinition } from '@grpc/proto-loader';
import { resolve } from 'node:path';
import {
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  createPrismaClient,
  createPrismaHeroRepository
} from '@dota/core';
import { createRestApp } from '../apps/rest-api/src/app.js';
import { createGraphqlApp } from '../apps/graphql-api/src/app.js';
import { startGrpcServer } from '../apps/grpc-api/src/server.js';

type JsonRecord = Record<string, unknown>;

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));
const benchmarkService = createHeroBenchmarkService(
  createHeroCatalogService(createInMemoryHeroRepository()),
  service
);
const grpcPort = 51051;
let rest: Awaited<ReturnType<typeof createRestApp>>;
let graphql: Awaited<ReturnType<typeof createGraphqlApp>>;
let grpcServer: grpc.Server;
let restUrl = '';
let graphqlUrl = '';
let grpcClient: grpc.Client;
let grpcMethod: ProtoServiceDefinition['GetHeroes'];
let grpcHeroMethod: ProtoServiceDefinition['GetHero'];
let grpcBenchmarkHeroMethod: ProtoServiceDefinition['GetBenchmarkHero'];

const query = `query {
  heroes {
    id name localizedName primaryAttribute attackType roles complexity imageUrl lore
    baseStats { health mana armor attackDamageMin attackDamageMax strength agility intelligence movementSpeed attackRange }
    abilities { id name description abilityType damageType cooldown manaCost imageUrl attributes { key value } }
    talents { id tier choice description }
    skillBuild
    builds { phase label patch source items { name quantity notes sortOrder } }
    strategy gameplayTips guidePatch recommendationSource
  }
}`;

beforeAll(async () => {
  rest = await createRestApp(service, benchmarkService);
  graphql = await createGraphqlApp(service, benchmarkService);
  const [restAddress, graphqlAddress] = await Promise.all([
    rest.listen({ host: '127.0.0.1', port: 0 }),
    graphql.listen({ host: '127.0.0.1', port: 0 })
  ]);
  restUrl = restAddress;
  graphqlUrl = graphqlAddress;
  grpcServer = await startGrpcServer(service, grpcPort, benchmarkService);

  const packageDefinition = protoLoader.loadSync(resolve('contracts/protobuf/hero_catalog.proto'), {
    keepCase: false, longs: Number, enums: String, defaults: true, oneofs: true
  });
  const serviceDefinition = packageDefinition['dota.heroes.v1.HeroCatalog'] as ProtoServiceDefinition;
  const method = serviceDefinition['GetHeroes'];
  if (!method) throw new Error('GetHeroes protobuf method definition is missing.');
  grpcMethod = method;
  const heroMethod = serviceDefinition['GetHero'];
  if (!heroMethod) throw new Error('GetHero protobuf method definition is missing.');
  grpcHeroMethod = heroMethod;
  const benchmarkMethod = serviceDefinition['GetBenchmarkHero'];
  if (!benchmarkMethod) throw new Error('GetBenchmarkHero protobuf method definition is missing.');
  grpcBenchmarkHeroMethod = benchmarkMethod;
  grpcClient = new grpc.Client(`127.0.0.1:${grpcPort}`, grpc.credentials.createInsecure());
}, 30_000);

afterAll(async () => {
  grpcClient?.close();
  if (grpcServer) {
    await new Promise<void>((resolveShutdown, rejectShutdown) => {
      grpcServer.tryShutdown((error) => error ? rejectShutdown(error) : resolveShutdown());
    });
  }
  await Promise.all([rest?.close(), graphql?.close()]);
  await prisma.$disconnect();
});

function object(value: unknown): JsonRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Expected an object from an API response.');
  }
  return value as JsonRecord;
}

function records(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) throw new Error('Expected an array from an API response.');
  return value.map(object);
}

function normalized(hero: JsonRecord): JsonRecord {
  const abilities = records(hero['abilities']).map((ability) => {
    const attrs = ability['attributes'];
    const attributes = Array.isArray(attrs)
      ? Object.fromEntries(records(attrs).map((entry) => [entry['key'], entry['value']]))
      : attrs;
    return { ...ability, attributes };
  });
  const builds = records(hero['builds']).map((build) => ({
    ...build,
    items: records(build['items']).map((item) => {
      const cleanItem = Object.fromEntries(
        Object.entries(item).filter(([key]) => key !== '_notes')
      );
      return { ...cleanItem, notes: item['notes'] || null };
    })
  }));
  return { ...hero, abilities, builds };
}

describe('REST, GraphQL and gRPC contract parity', () => {
  it('returns equivalent complete business data for the same hero', async () => {
    const restResponse = await fetch(`${restUrl}/api/v1/heroes`);
    expect(restResponse.status).toBe(200);
    const restData = object(await restResponse.json());

    const graphqlResponse = await fetch(`${graphqlUrl}/graphql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query })
    });
    expect(graphqlResponse.status).toBe(200);
    const graphqlData = object(await graphqlResponse.json());
    expect(graphqlData['errors']).toBeUndefined();

    const grpcResponse = await new Promise<JsonRecord>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        grpcMethod.path,
        grpcMethod.requestSerialize,
        grpcMethod.responseDeserialize,
        {},
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetHeroes returned no response.'));
          else resolveCall(object(response));
        }
      );
    });
    const grpcData = object(grpcResponse);

    const restHero = records(restData['data']).find((hero) => hero['id'] === 2);
    const graphqlHero = records(object(graphqlData['data'])['heroes']).find((hero) => hero['id'] === 2);
    const grpcHero = records(grpcData['heroes']).find((hero) => hero['id'] === 2);
    expect(restHero).toBeDefined();
    expect(graphqlHero).toBeDefined();
    expect(grpcHero).toBeDefined();
    expect(normalized(restHero!)).toEqual(normalized(graphqlHero!));
    expect(normalized(restHero!)).toEqual(normalized(grpcHero!));
  });

  it('returns equivalent single-hero data through each protocol', async () => {
    const restResponse = await fetch(`${restUrl}/api/v1/heroes/2`);
    expect(restResponse.status).toBe(200);
    const restHero = object(object(await restResponse.json())['data']);

    const graphqlResponse = await fetch(`${graphqlUrl}/graphql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: `query Hero($id: Int!) {
          hero(id: $id) {
            id name localizedName primaryAttribute attackType roles complexity imageUrl lore
            baseStats { health mana armor attackDamageMin attackDamageMax strength agility intelligence movementSpeed attackRange }
            abilities { id name description abilityType damageType cooldown manaCost imageUrl attributes { key value } }
            talents { id tier choice description }
            skillBuild
            builds { phase label patch source items { name quantity notes sortOrder } }
            strategy gameplayTips guidePatch recommendationSource
          }
        }`,
        variables: { id: 2 }
      })
    });
    expect(graphqlResponse.status).toBe(200);
    const graphqlData = object(await graphqlResponse.json());
    expect(graphqlData['errors']).toBeUndefined();
    const graphqlHero = object(object(graphqlData['data'])['hero']);

    const grpcResponse = await new Promise<JsonRecord>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        grpcHeroMethod.path,
        grpcHeroMethod.requestSerialize,
        grpcHeroMethod.responseDeserialize,
        { id: 2 },
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetHero returned no response.'));
          else resolveCall(object(response));
        }
      );
    });
    const grpcHero = object(grpcResponse['hero']);

    expect(normalized(restHero)).toEqual(normalized(graphqlHero));
    expect(normalized(restHero)).toEqual(normalized(grpcHero));
  });

  it.each([
    ['IN_MEMORY', 'in-memory'],
    ['POSTGRES', 'postgres']
  ] as const)('returns equivalent %s benchmark data through all protocols', async (scenario, restScenario) => {
    const restResponse = await fetch(`${restUrl}/benchmark/${restScenario}/heroes/2`);
    expect(restResponse.status).toBe(200);
    const restHero = object(object(await restResponse.json())['data']);

    const graphqlResponse = await fetch(`${graphqlUrl}/graphql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: `query BenchmarkHero($id: Int!, $scenario: BenchmarkScenario!) {
          benchmarkHero(id: $id, scenario: $scenario) {
            id name localizedName primaryAttribute attackType roles complexity imageUrl lore
            baseStats { health mana armor attackDamageMin attackDamageMax strength agility intelligence movementSpeed attackRange }
            abilities { id name description abilityType damageType cooldown manaCost imageUrl attributes { key value } }
            talents { id tier choice description }
            skillBuild
            builds { phase label patch source items { name quantity notes sortOrder } }
            strategy gameplayTips guidePatch recommendationSource
          }
        }`,
        variables: { id: 2, scenario }
      })
    });
    expect(graphqlResponse.status).toBe(200);
    const graphqlData = object(await graphqlResponse.json());
    expect(graphqlData['errors']).toBeUndefined();
    const graphqlHero = object(object(graphqlData['data'])['benchmarkHero']);

    const grpcResponse = await new Promise<JsonRecord>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        grpcBenchmarkHeroMethod.path,
        grpcBenchmarkHeroMethod.requestSerialize,
        grpcBenchmarkHeroMethod.responseDeserialize,
        { id: 2, scenario },
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetBenchmarkHero returned no response.'));
          else resolveCall(object(response));
        }
      );
    });
    const grpcHero = object(grpcResponse['hero']);

    expect(normalized(restHero)).toEqual(normalized(graphqlHero));
    expect(normalized(restHero)).toEqual(normalized(grpcHero));
  });
});
