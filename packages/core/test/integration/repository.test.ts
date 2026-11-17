import { afterAll, describe, expect, it } from 'vitest';
import {
  createHeroCatalogService,
  createPrismaClient,
  createPrismaHeroRepository
} from '@dota/core';

const prisma = createPrismaClient();
const service = createHeroCatalogService(createPrismaHeroRepository(prisma));

describe('PostgreSQL hero repository', () => {
  it('loads related hero data in the shared catalog query', async () => {
    const heroes = await service.getHeroes();
    const axe = heroes.find((hero) => hero.id === 2);

    expect(heroes.length).toBeGreaterThanOrEqual(3);
    expect(axe).toMatchObject({
      name: 'Axe',
      baseStats: { health: 670 },
      recommendationSource: expect.stringContaining('not an official Valve recommendation')
    });
    expect(axe?.abilities).toHaveLength(4);
    expect(axe?.talents.length).toBeGreaterThan(0);
    expect(axe?.builds.map(({ phase }) => phase)).toEqual([
      'STARTING', 'EARLY_GAME', 'CORE', 'SITUATIONAL', 'LATE_GAME'
    ]);
    await expect(service.getHero(2)).resolves.toMatchObject({ name: 'Axe', abilities: expect.any(Array) });
    await expect(service.getHero(9999)).resolves.toBeNull();
  });
});

afterAll(async () => prisma.$disconnect());
