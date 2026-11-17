import type { Hero } from '../domain/hero.js';

export interface HeroRepository {
  findAll(): Promise<Hero[]>;
  findById(id: number): Promise<Hero | null>;
}

export interface HeroCatalogService {
  getHeroes(): Promise<Hero[]>;
  getHero(id: number): Promise<Hero | null>;
}

export function createHeroCatalogService(repository: HeroRepository): HeroCatalogService {
  return {
    getHeroes: () => repository.findAll(),
    getHero: (id) => repository.findById(id)
  };
}
