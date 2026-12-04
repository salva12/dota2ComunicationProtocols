import type { Hero } from '../domain/hero.js';

export interface HeroRepository {
  findAll(): Promise<Hero[]>;
  findById(id: number): Promise<Hero | null>;
}

export interface HeroCatalogService {
  getHeroes(): Promise<Hero[]>;
  getHero(id: number): Promise<Hero | null>;
}

export type BenchmarkScenario = 'IN_MEMORY' | 'POSTGRES';

export interface HeroBenchmarkService {
  getHero(scenario: BenchmarkScenario, id: number): Promise<Hero | null>;
}

export function createHeroCatalogService(repository: HeroRepository): HeroCatalogService {
  return {
    getHeroes: () => repository.findAll(),
    getHero: (id) => repository.findById(id)
  };
}

export function createHeroBenchmarkService(
  inMemoryCatalog: HeroCatalogService,
  postgresCatalog: HeroCatalogService
): HeroBenchmarkService {
  return {
    getHero: (scenario, id) => scenario === 'IN_MEMORY'
      ? inMemoryCatalog.getHero(id)
      : postgresCatalog.getHero(id)
  };
}
