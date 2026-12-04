import { describe, expect, it, vi } from 'vitest';
import {
  createHeroBenchmarkService,
  createHeroCatalogService,
  createInMemoryHeroRepository,
  type Hero
} from '@dota/core';

describe('hero catalog application service', () => {
  it('returns the repository catalog without protocol-specific transformation', async () => {
    const records: Hero[] = [{
      id: 2,
      name: 'Axe',
      localizedName: 'Axe',
      primaryAttribute: 'STRENGTH',
      attackType: 'MELEE',
      roles: [],
      complexity: 1,
      imageUrl: 'https://example.test/axe.png',
      lore: 'A demo hero.',
      baseStats: null,
      abilities: [],
      talents: [],
      skillBuild: [],
      builds: [],
      strategy: 'A demo strategy.',
      gameplayTips: [],
      guidePatch: '7.39c',
      recommendationSource: 'Community demo'
    }];
    const repository = {
      findAll: vi.fn().mockResolvedValue(records),
      findById: vi.fn().mockResolvedValue(records[0])
    };
    const service = createHeroCatalogService(repository);

    await expect(service.getHeroes()).resolves.toBe(records);
    expect(repository.findAll).toHaveBeenCalledOnce();
    await expect(service.getHero(2)).resolves.toBe(records[0]);
    expect(repository.findById).toHaveBeenCalledWith(2);
  });

  describe('hero benchmark scenario routing', () => {
    it('serves the static fixture without calling the PostgreSQL catalog', async () => {
      const postgresCatalog = {
        getHeroes: vi.fn(),
        getHero: vi.fn()
      };
      const memoryCatalog = createHeroCatalogService(createInMemoryHeroRepository());
      const benchmark = createHeroBenchmarkService(memoryCatalog, postgresCatalog);

      const result = await benchmark.getHero('IN_MEMORY', 2);

      expect(result?.name).toBe('Axe');
      expect(postgresCatalog.getHero).not.toHaveBeenCalled();
    });

    it('routes the PostgreSQL scenario to the database-backed catalog', async () => {
      const memoryCatalog = {
        getHeroes: vi.fn(),
        getHero: vi.fn()
      };
      const postgresHero = { id: 2, name: 'Axe' } as Hero;
      const postgresCatalog = {
        getHeroes: vi.fn(),
        getHero: vi.fn().mockResolvedValue(postgresHero)
      };
      const benchmark = createHeroBenchmarkService(memoryCatalog, postgresCatalog);

      await expect(benchmark.getHero('POSTGRES', 2)).resolves.toBe(postgresHero);
      expect(postgresCatalog.getHero).toHaveBeenCalledWith(2);
      expect(memoryCatalog.getHero).not.toHaveBeenCalled();
    });
  });

  it('propagates repository failures instead of returning an empty catalog', async () => {
    const failure = new Error('database unavailable');
    const service = createHeroCatalogService({
      findAll: () => Promise.reject(failure),
      findById: () => Promise.reject(failure)
    });

    await expect(service.getHeroes()).rejects.toBe(failure);
  });
});
