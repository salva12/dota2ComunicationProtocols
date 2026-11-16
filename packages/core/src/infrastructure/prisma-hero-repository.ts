import type { PrismaClient } from '@prisma/client';
import type { HeroRepository } from '../application/hero-catalog.js';
import type { Hero, HeroBuild } from '../domain/hero.js';

export function createPrismaHeroRepository(prisma: PrismaClient): HeroRepository {
  return {
    async findAll(): Promise<Hero[]> {
      const rows = await prisma.hero.findMany({
        orderBy: { id: 'asc' },
        include: {
          baseStats: true,
          roles: { orderBy: { role: 'asc' } },
          abilities: {
            orderBy: { orderIndex: 'asc' },
            include: { ability: true }
          },
          talents: { orderBy: [{ tier: 'asc' }, { choice: 'asc' }] },
          builds: {
            orderBy: { phase: 'asc' },
            include: { items: { orderBy: { sortOrder: 'asc' } } }
          }
        }
      });

      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        localizedName: row.localizedName,
        primaryAttribute: row.primaryAttribute,
        attackType: row.attackType,
        roles: row.roles.map(({ role }) => role),
        complexity: row.complexity,
        imageUrl: row.imageUrl,
        lore: row.lore,
        baseStats: row.baseStats,
        abilities: row.abilities.map(({ ability }) => ({
          ...ability,
          attributes: ability.attributes as Record<string, string>
        })),
        talents: row.talents,
        skillBuild: row.skillBuild as string[],
        builds: row.builds.map((build): HeroBuild => ({
          phase: build.phase,
          label: build.label,
          patch: build.patch,
          source: build.source,
          items: build.items
        })),
        strategy: row.strategy,
        gameplayTips: row.gameplayTips as string[],
        guidePatch: row.guidePatch,
        recommendationSource: row.recommendationSource
      }));
    }
  };
}
