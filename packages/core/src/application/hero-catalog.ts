import type { Hero } from '../domain/hero.js';

export interface HeroRepository {
  findAll(): Promise<Hero[]>;
}

export interface HeroCatalogService {
  getHeroes(): Promise<Hero[]>;
}

export function createHeroCatalogService(repository: HeroRepository): HeroCatalogService {
  return {
    getHeroes: () => repository.findAll()
  };
}
