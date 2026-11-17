import { describe, expect, it, vi } from 'vitest';
import { createHeroCatalogService, type Hero } from '@dota/core';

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

  it('propagates repository failures instead of returning an empty catalog', async () => {
    const failure = new Error('database unavailable');
    const service = createHeroCatalogService({
      findAll: () => Promise.reject(failure),
      findById: () => Promise.reject(failure)
    });

    await expect(service.getHeroes()).rejects.toBe(failure);
  });
});
