import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import grpc from '@grpc/grpc-js';
import protoLoader, { type ServiceDefinition as ProtoServiceDefinition } from '@grpc/proto-loader';
import { createRestApp } from '../apps/rest-api/src/app.js';
import { createGraphqlApp } from '../apps/graphql-api/src/app.js';
import { startGrpcServer } from '../apps/grpc-api/src/server.js';
import { createPlaygroundRelay } from '../apps/grpc-api/src/playground-relay.js';
import {
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  type Hero,
  type HeroCatalogService
} from '@dota/core';

const hero: Hero = {
  id: 2,
  name: 'Axe',
  localizedName: 'Axe',
  primaryAttribute: 'STRENGTH',
  attackType: 'MELEE',
  roles: ['Initiator'],
  complexity: 1,
  imageUrl: 'https://example.test/axe.png',
  lore: 'A frontline warrior.',
  baseStats: {
    health: 670, mana: 291, armor: 2, attackDamageMin: 49, attackDamageMax: 53,
    strength: 25, agility: 20, intelligence: 18, movementSpeed: 310, attackRange: 150
  },
  abilities: [{
    id: 'axe_call',
    name: 'Berserker’s Call',
    description: 'Taunts nearby enemies.',
    abilityType: 'Active',
    damageType: 'Physical',
    cooldown: '16/14/12/10',
    manaCost: '80/90/100/110',
    attributes: { radius: '300' },
    imageUrl: 'https://example.test/axe-call.png'
  }],
  talents: [{ id: 1, tier: 10, choice: 'Left', description: '+8 Strength' }],
  skillBuild: ['Berserker’s Call', 'Counter Helix'],
  builds: [{
    phase: 'STARTING',
    label: 'Starting items',
    patch: '7.39c',
    source: 'Community demo guide; not an official Valve recommendation',
    items: [{ name: 'Tango', quantity: 1, notes: null, sortOrder: 0 }]
  }],
  strategy: 'Take space early.',
  gameplayTips: ['Initiate with Berserker’s Call.'],
  guidePatch: '7.39c',
  recommendationSource: 'Community demo guide; not an official Valve recommendation'
};
const service: HeroCatalogService = {
  getHeroes: async () => [hero],
  getHero: async (id) => id === hero.id ? hero : null
};
const benchmarkService = createHeroBenchmarkService(
  createHeroCatalogService(createInMemoryHeroRepository()),
  service
);
const grpcPort = 51052;
const relayPort = 51053;
let rest: Awaited<ReturnType<typeof createRestApp>>;
let graphql: Awaited<ReturnType<typeof createGraphqlApp>>;
let relay: Awaited<ReturnType<typeof createPlaygroundRelay>>;
let grpcServer: grpc.Server;
let grpcClient: grpc.Client;
let getHeroMethod: ProtoServiceDefinition['GetHero'];
let benchmarkHeroMethod: ProtoServiceDefinition['GetBenchmarkHero'];
let grpcMethod: ProtoServiceDefinition['GetHeroes'];

beforeAll(async () => {
  rest = await createRestApp(service, benchmarkService);
  graphql = await createGraphqlApp(service, benchmarkService);
  grpcServer = await startGrpcServer(service, grpcPort, benchmarkService);
  relay = await createPlaygroundRelay(`127.0.0.1:${grpcPort}`);
  await relay.listen({ host: '127.0.0.1', port: relayPort });
  const packageDefinition = protoLoader.loadSync('contracts/protobuf/hero_catalog.proto', {
    keepCase: false, longs: Number, enums: String, defaults: true, oneofs: true
  });
  const serviceDefinition = packageDefinition['dota.heroes.v1.HeroCatalog'] as ProtoServiceDefinition;
  const method = serviceDefinition['GetHeroes'];
  if (!method) throw new Error('GetHeroes protobuf method definition is missing.');
  grpcMethod = method;
  const getHero = serviceDefinition['GetHero'];
  if (!getHero) throw new Error('GetHero protobuf method definition is missing.');
  getHeroMethod = getHero;
  const benchmarkHeroMethodDefinition = serviceDefinition['GetBenchmarkHero'];
  if (!benchmarkHeroMethodDefinition) throw new Error('GetBenchmarkHero protobuf method definition is missing.');
  benchmarkHeroMethod = benchmarkHeroMethodDefinition;
  grpcClient = new grpc.Client(`127.0.0.1:${grpcPort}`, grpc.credentials.createInsecure());
}, 30_000);

afterAll(async () => {
  grpcClient?.close();
  await relay?.close();
  if (grpcServer) {
    await new Promise<void>((resolveShutdown, rejectShutdown) => {
      grpcServer.tryShutdown((error) => error ? rejectShutdown(error) : resolveShutdown());
    });
  }
  await Promise.all([rest?.close(), graphql?.close()]);
});

describe('protocol adapters', () => {
  it('serve the same injected catalog and enforce REST query validation', async () => {
    const restResponse = await rest.inject({ method: 'GET', url: '/api/v1/heroes' });
    expect(restResponse.statusCode).toBe(200);
    expect(restResponse.json().data[0].name).toBe('Axe');

    const openapiResponse = await rest.inject({ method: 'GET', url: '/openapi.json' });
    expect(openapiResponse.statusCode).toBe(200);
    expect(openapiResponse.json().openapi).toBe('3.0.3');
    expect(openapiResponse.json().paths['/api/v1/heroes']).toBeDefined();
    expect(openapiResponse.json().paths['/api/v1/heroes'].get.parameters ?? []).toEqual([]);

    const invalidQuery = await rest.inject({ method: 'GET', url: '/api/v1/heroes?unexpected=true' });
    expect(invalidQuery.statusCode).toBe(400);
    expect(invalidQuery.json().error.code).toBe('VALIDATION_ERROR');

    const restHero = await rest.inject({ method: 'GET', url: '/api/v1/heroes/2' });
    expect(restHero.statusCode).toBe(200);
    expect(restHero.json().data).toMatchObject({ id: 2, name: 'Axe' });
    expect((await rest.inject({ method: 'GET', url: '/api/v1/heroes/0' })).statusCode).toBe(400);
    expect((await rest.inject({ method: 'GET', url: '/api/v1/heroes/999' })).statusCode).toBe(404);

    const graphqlResponse = await graphql.inject({
      method: 'POST',
      url: '/graphql',
      payload: {
        query: 'query Hero($id: Int!) { hero(id: $id) { id name abilities { name attributes { key value } } } }',
        variables: { id: 2 }
      }
    });
    expect(graphqlResponse.statusCode).toBe(200);
    const graphqlHero = graphqlResponse.json().data.hero;
    expect(graphqlHero).toMatchObject({
      id: 2,
      name: 'Axe',
      abilities: [{ name: 'Berserker’s Call', attributes: [{ key: 'radius', value: '300' }] }]
    });
    const missingGraphqlHero = await graphql.inject({
      method: 'POST',
      url: '/graphql',
      payload: {
        query: 'query Hero($id: Int!) { hero(id: $id) { id name } }',
        variables: { id: 999 }
      }
    });
    expect(missingGraphqlHero.json().data.hero).toBeNull();
    const graphiqlResponse = await graphql.inject({ method: 'GET', url: '/' });
    expect(graphiqlResponse.statusCode).toBe(200);
    expect(graphiqlResponse.headers['content-type']).toContain('text/html');

    const grpcResponse = await new Promise<Record<string, unknown>>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        grpcMethod.path,
        grpcMethod.requestSerialize,
        grpcMethod.responseDeserialize,
        {},
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetHeroes returned no response.'));
          else resolveCall(response as Record<string, unknown>);
        }
      );
    });
    const grpcHeroes = grpcResponse['heroes'] as Array<Record<string, unknown>>;
    expect(grpcHeroes[0]).toMatchObject({
      id: 2,
      name: 'Axe',
      abilities: [{ name: 'Berserker’s Call', attributes: { radius: '300' } }],
      builds: [{ phase: 'STARTING', items: [{ name: 'Tango', quantity: 1 }] }],
      recommendationSource: 'Community demo guide; not an official Valve recommendation'
    });

    const grpcHero = await new Promise<Record<string, unknown>>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        getHeroMethod.path,
        getHeroMethod.requestSerialize,
        getHeroMethod.responseDeserialize,
        { id: 2 },
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetHero returned no response.'));
          else resolveCall(response as Record<string, unknown>);
        }
      );
    });
    expect(grpcHero['hero']).toMatchObject({ id: 2, name: 'Axe' });

    const memoryRest = await rest.inject({ method: 'GET', url: '/benchmark/in-memory/heroes/2' });
    const postgresRest = await rest.inject({ method: 'GET', url: '/benchmark/postgres/heroes/2' });
    expect(memoryRest.json().data).toMatchObject({ id: 2, name: 'Axe' });
    expect(postgresRest.json().data).toMatchObject({ id: 2, name: 'Axe' });

    const memoryGraphql = await graphql.inject({
      method: 'POST',
      url: '/graphql',
      payload: {
        query: 'query Benchmark($id: Int!, $scenario: BenchmarkScenario!) { benchmarkHero(id: $id, scenario: $scenario) { id name } }',
        variables: { id: 2, scenario: 'IN_MEMORY' }
      }
    });
    expect(memoryGraphql.json().data.benchmarkHero).toMatchObject({ id: 2, name: 'Axe' });

    const memoryGrpc = await new Promise<Record<string, unknown>>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        benchmarkHeroMethod.path,
        benchmarkHeroMethod.requestSerialize,
        benchmarkHeroMethod.responseDeserialize,
        { id: 2, scenario: 'IN_MEMORY' },
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetBenchmarkHero returned no response.'));
          else resolveCall(response as Record<string, unknown>);
        }
      );
    });
    expect(memoryGrpc['hero']).toMatchObject({ id: 2, name: 'Axe' });

    const postgresGrpc = await new Promise<Record<string, unknown>>((resolveCall, rejectCall) => {
      grpcClient.makeUnaryRequest(
        benchmarkHeroMethod.path,
        benchmarkHeroMethod.requestSerialize,
        benchmarkHeroMethod.responseDeserialize,
        { id: 2, scenario: 'POSTGRES' },
        (error, response) => {
          if (error) rejectCall(error);
          else if (!response) rejectCall(new Error('GetBenchmarkHero returned no response.'));
          else resolveCall(response as Record<string, unknown>);
        }
      );
    });
    expect(postgresGrpc['hero']).toMatchObject({ id: 2, name: 'Axe' });

    const relayedHero = await relay.inject({ method: 'GET', url: '/heroes/2' });
    expect(relayedHero.statusCode).toBe(200);
    expect(relayedHero.json()).toMatchObject({
      data: { id: 2, name: 'Axe' },
      metrics: { grpcRoundTripMs: expect.any(Number), protobufBytes: expect.any(Number) }
    });
    expect((await relay.inject({ method: 'GET', url: '/heroes/999' })).statusCode).toBe(404);
  });
});
