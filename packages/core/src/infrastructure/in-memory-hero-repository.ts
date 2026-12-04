import type { HeroRepository } from '../application/hero-catalog.js';
import { benchmarkHero } from '../domain/benchmark-hero.js';

export function createInMemoryHeroRepository(): HeroRepository {
  return {
    async findAll() {
      return [benchmarkHero];
    },
    async findById(id) {
      return id === benchmarkHero.id ? benchmarkHero : null;
    }
  };
}
