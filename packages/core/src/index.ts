export { createHeroBenchmarkService, createHeroCatalogService } from './application/hero-catalog.js';
export type {
  BenchmarkScenario,
  HeroBenchmarkService,
  HeroCatalogService,
  HeroRepository
} from './application/hero-catalog.js';
export { createPrismaClient } from './infrastructure/prisma-client.js';
export { createPrismaHeroRepository } from './infrastructure/prisma-hero-repository.js';
export { createInMemoryHeroRepository } from './infrastructure/in-memory-hero-repository.js';
export { benchmarkHero } from './domain/benchmark-hero.js';
export type {
  Ability,
  AttackType,
  BaseStats,
  BuildItem,
  BuildPhase,
  Hero,
  HeroBuild,
  PrimaryAttribute,
  Talent
} from './domain/hero.js';
