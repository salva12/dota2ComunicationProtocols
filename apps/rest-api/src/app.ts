import Fastify, { type FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { BenchmarkScenario, HeroBenchmarkService, HeroCatalogService } from '@dota/core';

const objectString = { type: 'object', additionalProperties: { type: 'string' } };
const stringArray = { type: 'array', items: { type: 'string' } };

const schemas = [
  {
    $id: 'BaseStats',
    type: 'object',
    required: ['health', 'mana', 'armor', 'attackDamageMin', 'attackDamageMax', 'strength', 'agility', 'intelligence', 'movementSpeed', 'attackRange'],
    properties: {
      health: { type: 'integer' }, mana: { type: 'integer' }, armor: { type: 'number' },
      attackDamageMin: { type: 'integer' }, attackDamageMax: { type: 'integer' },
      strength: { type: 'number' }, agility: { type: 'number' }, intelligence: { type: 'number' },
      movementSpeed: { type: 'integer' }, attackRange: { type: 'integer' }
    }
  },
  {
    $id: 'Ability',
    type: 'object',
    required: ['id', 'name', 'description', 'abilityType', 'damageType', 'cooldown', 'manaCost', 'attributes', 'imageUrl'],
    properties: {
      id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
      abilityType: { type: 'string' }, damageType: { type: 'string' }, cooldown: { type: 'string' },
      manaCost: { type: 'string' }, attributes: objectString, imageUrl: { type: 'string', format: 'uri' }
    }
  },
  {
    $id: 'Talent',
    type: 'object',
    required: ['id', 'tier', 'choice', 'description'],
    properties: {
      id: { type: 'integer' }, tier: { type: 'integer' },
      choice: { type: 'string' }, description: { type: 'string' }
    }
  },
  {
    $id: 'BuildItem',
    type: 'object',
    required: ['name', 'quantity', 'sortOrder'],
    properties: {
      name: { type: 'string' }, quantity: { type: 'integer' },
      notes: { type: ['string', 'null'] }, sortOrder: { type: 'integer' }
    }
  },
  {
    $id: 'HeroBuild',
    type: 'object',
    required: ['phase', 'label', 'patch', 'source', 'items'],
    properties: {
      phase: { type: 'string', enum: ['STARTING', 'EARLY_GAME', 'CORE', 'SITUATIONAL', 'LATE_GAME'] },
      label: { type: 'string' }, patch: { type: 'string' }, source: { type: 'string' },
      items: { type: 'array', items: { $ref: 'BuildItem#' } }
    }
  },
  {
    $id: 'Hero',
    type: 'object',
    required: ['id', 'name', 'localizedName', 'primaryAttribute', 'attackType', 'roles', 'complexity', 'imageUrl', 'lore', 'baseStats', 'abilities', 'talents', 'skillBuild', 'builds', 'strategy', 'gameplayTips', 'guidePatch', 'recommendationSource'],
    properties: {
      id: { type: 'integer' }, name: { type: 'string' }, localizedName: { type: 'string' },
      primaryAttribute: { type: 'string', enum: ['STRENGTH', 'AGILITY', 'INTELLIGENCE', 'UNIVERSAL'] },
      attackType: { type: 'string', enum: ['MELEE', 'RANGED'] }, roles: stringArray,
      complexity: { type: 'integer', minimum: 1, maximum: 3 },
      imageUrl: { type: 'string', format: 'uri' }, lore: { type: 'string' },
      baseStats: { anyOf: [{ $ref: 'BaseStats#' }, { type: 'null' }] },
      abilities: { type: 'array', items: { $ref: 'Ability#' } },
      talents: { type: 'array', items: { $ref: 'Talent#' } },
      skillBuild: stringArray, builds: { type: 'array', items: { $ref: 'HeroBuild#' } },
      strategy: { type: 'string' }, gameplayTips: stringArray,
      guidePatch: { type: 'string' }, recommendationSource: { type: 'string' }
    }
  },
  {
    $id: 'HeroCatalogResponse',
    type: 'object',
    required: ['data'],
    properties: { data: { type: 'array', items: { $ref: 'Hero#' } } }
  },
  {
    $id: 'HeroResponse',
    type: 'object',
    required: ['data'],
    properties: { data: { $ref: 'Hero#' } }
  },
  {
    $id: 'ErrorResponse',
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'object', required: ['code', 'message'],
        properties: { code: { type: 'string' }, message: { type: 'string' } }
      }
    }
  }
];

export async function createRestApp(
  service: HeroCatalogService,
  benchmarkService: HeroBenchmarkService
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? 'info' },
    ajv: { customOptions: { removeAdditional: false } }
  });

  for (const schema of schemas) app.addSchema(schema);

  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'Dota 2 Heroes API',
        version: '1.0.0',
        description: 'Community/demo hero catalog. Builds and strategy are not official Valve recommendations.'
      },
      tags: [{ name: 'heroes', description: 'Dota 2 hero catalog' }],
      components: { securitySchemes: {} }
    }
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/openapi.json', async () => app.swagger());
  app.get('/api/v1/heroes', {
    schema: {
      tags: ['heroes'],
      summary: 'Get the complete hero catalog',
      description: 'Returns all heroes, abilities, talents, builds, base statistics, lore and community guide data.',
      querystring: { type: 'object', properties: {}, additionalProperties: false },
      response: {
        200: { $ref: 'HeroCatalogResponse#' },
        400: { $ref: 'ErrorResponse#' },
        500: { $ref: 'ErrorResponse#' }
      }
    }
  }, async () => ({ data: await service.getHeroes() }));

  app.get<{ Params: { id: number } }>('/api/v1/heroes/:id', {
    schema: {
      tags: ['heroes'],
      summary: 'Get one hero by ID',
      description: 'Returns a hero and all associated catalog and community guide data.',
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'integer', minimum: 1 } },
        additionalProperties: false
      },
      response: {
        200: { $ref: 'HeroResponse#' },
        400: { $ref: 'ErrorResponse#' },
        404: { $ref: 'ErrorResponse#' },
        500: { $ref: 'ErrorResponse#' }
      }
    }
  }, async (request, reply) => {
    const hero = await service.getHero(request.params.id);
    if (!hero) {
      return reply.code(404).send({ error: { code: 'HERO_NOT_FOUND', message: `Hero ${request.params.id} was not found.` } });
    }
    return { data: hero };
  });

  app.get<{ Params: { id: number; scenario: 'in-memory' | 'postgres' } }>(
    '/benchmark/:scenario/heroes/:id',
    {
      schema: {
        tags: ['heroes'],
        summary: 'Benchmark one hero in a selected data scenario',
        description: 'Returns the same Axe response from memory without a database query, or from PostgreSQL.',
        params: {
          type: 'object',
          required: ['scenario', 'id'],
          properties: {
            scenario: { type: 'string', enum: ['in-memory', 'postgres'] },
            id: { type: 'integer', minimum: 1 }
          },
          additionalProperties: false
        },
        response: {
          200: { $ref: 'HeroResponse#' },
          400: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
          500: { $ref: 'ErrorResponse#' }
        }
      }
    },
    async (request, reply) => {
      const scenario: BenchmarkScenario = request.params.scenario === 'in-memory' ? 'IN_MEMORY' : 'POSTGRES';
      const hero = await benchmarkService.getHero(scenario, request.params.id);
      if (!hero) {
        return reply.code(404).send({
          error: { code: 'HERO_NOT_FOUND', message: `Hero ${request.params.id} was not found.` }
        });
      }
      return { data: hero };
    }
  );

  app.setErrorHandler((error, request, reply) => {
    if (
      typeof error === 'object' &&
      error !== null &&
      'validation' in error &&
      Array.isArray(error.validation)
    ) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: 'Unexpected query parameters.' } });
    }
    request.log.error({ err: error }, 'Request failed');
    return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
  });
  return app;
}
