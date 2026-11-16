import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const communitySource = 'Community demo guide; not an official Valve recommendation';
const patch = '7.39c';

const heroes = [
  {
    id: 2,
    name: 'Axe',
    localizedName: 'Axe',
    primaryAttribute: 'STRENGTH',
    attackType: 'MELEE',
    complexity: 1,
    imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/axe.png',
    lore: 'A fearless frontline warrior who thrives in the middle of a fight and punishes enemies for attacking.',
    skillBuild: ['Berserker’s Call', 'Counter Helix', 'Counter Helix', 'Battle Hunger', 'Counter Helix', 'Culling Blade'],
    strategy: 'Take space early, initiate with Berserker’s Call, and use Culling Blade to secure low-health targets.',
    gameplayTips: ['Blink into multiple enemies before using Berserker’s Call.', 'Counter Helix damage is physical; use armor reduction to amplify it.'],
    stats: { health: 670, mana: 291, armor: 2, attackDamageMin: 49, attackDamageMax: 53, strength: 25, agility: 20, intelligence: 18, movementSpeed: 310, attackRange: 150 },
    roles: ['Initiator', 'Durable', 'Disabler', 'Carry'],
    abilities: [
      ['axe_call', 'Berserker’s Call', 'Axe taunts nearby enemy units, forcing them to attack him.', 'Active', 'Physical', '16/14/12/10', '80/90/100/110', { radius: '300', bonusArmor: '12/13/14/15' }],
      ['axe_hunger', 'Battle Hunger', 'Afflicts an enemy with a damage-over-time debuff that slows them until they kill a unit.', 'Active', 'Physical', '20/15/10/5', '50/60/70/80', { duration: '12', movementSlow: '12%' }],
      ['axe_spin', 'Counter Helix', 'When attacked, Axe has a chance to spin and deal damage to nearby enemies.', 'Passive', 'Pure', '0.3', '0', { radius: '275', damage: '60/100/140/180' }],
      ['axe_culling', 'Culling Blade', 'Executes an enemy hero below the health threshold; a successful kill refreshes its cooldown.', 'Active', 'Pure', '100/85/70', '100/125/150', { killThreshold: '250/350/450' }]
    ],
    talents: [[10, 'Left', '+8 Strength'], [10, 'Right', '+6 Armor'], [15, 'Left', '+25 Movement Speed'], [15, 'Right', '+150 Berserker’s Call AoE'], [20, 'Left', '+100 Culling Blade Kill Threshold'], [20, 'Right', '+8 Counter Helix Damage']],
    builds: [
      ['STARTING', 'Starting items', [['Tango', 1], ['Quelling Blade', 1], ['Gauntlets of Strength', 2]]],
      ['EARLY_GAME', 'Early game', [['Boots of Speed', 1], ['Magic Wand', 1], ['Ring of Health', 1]]],
      ['CORE', 'Core items', [['Blink Dagger', 1], ['Blade Mail', 1], ['Phase Boots', 1]]],
      ['SITUATIONAL', 'Situational items', [['Black King Bar', 1], ['Lotus Orb', 1], ['Heaven’s Halberd', 1]]],
      ['LATE_GAME', 'Late game', [['Heart of Tarrasque', 1], ['Overwhelming Blink', 1], ['Aghanim’s Scepter', 1]]]
    ]
  },
  {
    id: 5,
    name: 'Crystal Maiden',
    localizedName: 'Crystal Maiden',
    primaryAttribute: 'INTELLIGENCE',
    attackType: 'RANGED',
    complexity: 1,
    imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/crystal_maiden.png',
    lore: 'A support mage who controls the battlefield with frost and helps allies sustain their spells.',
    skillBuild: ['Crystal Nova', 'Frostbite', 'Crystal Nova', 'Arcane Aura', 'Crystal Nova', 'Freezing Field'],
    strategy: 'Pressure lanes with slows and roots, provide mana sustain, and channel Freezing Field from a protected position.',
    gameplayTips: ['Use Frostbite to interrupt channeling and contain mobile targets.', 'Position carefully before channeling your ultimate.'],
    stats: { health: 494, mana: 267, armor: 1, attackDamageMin: 48, attackDamageMax: 54, strength: 17, agility: 16, intelligence: 18, movementSpeed: 280, attackRange: 600 },
    roles: ['Support', 'Disabler', 'Nuker'],
    abilities: [
      ['cm_nova', 'Crystal Nova', 'Creates a frost nova that damages and slows enemies in an area.', 'Active', 'Magical', '11/10/9/8', '115/135/155/175', { radius: '425', duration: '5' }],
      ['cm_frostbite', 'Frostbite', 'Encases an enemy in ice, rooting and damaging them over time.', 'Active', 'Magical', '9/8/7/6', '125/135/145/155', { heroDuration: '1.5/2/2.5/3' }],
      ['cm_aura', 'Arcane Aura', 'Passively increases mana regeneration for Crystal Maiden and her allies.', 'Passive', 'None', '0', '0', { allyManaRegeneration: '0.5/1/1.5/2' }],
      ['cm_freezing', 'Freezing Field', 'Channels a storm of icy explosions that slow and damage enemies around her.', 'Channelled', 'Magical', '100/95/90', '200/400/600', { duration: '10', radius: '810' }]
    ],
    talents: [[10, 'Left', '+200 Crystal Nova Cast Range'], [10, 'Right', '+15 Attack Speed'], [15, 'Left', '+125 Frostbite Cast Range'], [15, 'Right', '+250 Health'], [20, 'Left', '+1.5s Frostbite Duration'], [20, 'Right', '+50 Freezing Field Damage']],
    builds: [
      ['STARTING', 'Starting items', [['Tango', 1], ['Blood Grenade', 1], ['Observer Ward', 1]]],
      ['EARLY_GAME', 'Early game', [['Tranquil Boots', 1], ['Magic Wand', 1], ['Wind Lace', 1]]],
      ['CORE', 'Core items', [['Glimmer Cape', 1], ['Force Staff', 1], ['Aether Lens', 1]]],
      ['SITUATIONAL', 'Situational items', [['Ghost Scepter', 1], ['Aeon Disk', 1], ['Pavise', 1]]],
      ['LATE_GAME', 'Late game', [['Black King Bar', 1], ['Aghanim’s Scepter', 1], ['Scythe of Vyse', 1]]]
    ]
  },
  {
    id: 8,
    name: 'Juggernaut',
    localizedName: 'Juggernaut',
    primaryAttribute: 'AGILITY',
    attackType: 'MELEE',
    complexity: 1,
    imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/juggernaut.png',
    lore: 'A disciplined swordsman whose blade dance and brief moments of invulnerability make him a dependable carry.',
    skillBuild: ['Blade Fury', 'Blade Dance', 'Blade Fury', 'Healing Ward', 'Blade Fury', 'Omnislash'],
    strategy: 'Farm efficiently, use Blade Fury to survive or create pressure, and time Omnislash when targets are isolated.',
    gameplayTips: ['Healing Ward is fragile; move it behind your team during fights.', 'Avoid using Omnislash into large groups of creeps.'],
    stats: { health: 648, mana: 243, armor: 4, attackDamageMin: 54, attackDamageMax: 56, strength: 20, agility: 32, intelligence: 14, movementSpeed: 300, attackRange: 150 },
    roles: ['Carry', 'Pusher', 'Durable', 'Escape'],
    abilities: [
      ['jugg_fury', 'Blade Fury', 'Spins with the blade, damaging nearby enemies and granting spell immunity.', 'Active', 'Magical', '42/34/26/18', '120/110/100/90', { duration: '5', radius: '260' }],
      ['jugg_dance', 'Blade Dance', 'Gives Juggernaut a chance to deal critical damage on an attack.', 'Passive', 'Physical', '0', '0', { criticalChance: '35%', criticalDamage: '130/150/170/190%' }],
      ['jugg_ward', 'Healing Ward', 'Summons a ward that heals nearby allied units based on their maximum health.', 'Active', 'None', '60', '120', { duration: '25', healPerSecond: '2/3/4/5%' }],
      ['jugg_slash', 'Omnislash', 'Juggernaut leaps between enemy units, slashing them repeatedly.', 'Active', 'Physical', '130', '200/275/350', { duration: '3/3.25/3.5' }]
    ],
    talents: [[10, 'Left', '+5 All Stats'], [10, 'Right', '+10 Blade Fury Damage'], [15, 'Left', '+50 Blade Dance Damage'], [15, 'Right', '+1 Healing Ward Attacks to Kill'], [20, 'Left', '+150 Omnislash Slash Damage'], [20, 'Right', '+40 Movement Speed during Blade Fury']],
    builds: [
      ['STARTING', 'Starting items', [['Tango', 1], ['Quelling Blade', 1], ['Slippers of Agility', 2]]],
      ['EARLY_GAME', 'Early game', [['Power Treads', 1], ['Magic Wand', 1], ['Wraith Band', 1]]],
      ['CORE', 'Core items', [['Maelstrom', 1], ['Manta Style', 1], ['Butterfly', 1]]],
      ['SITUATIONAL', 'Situational items', [['Black King Bar', 1], ['Diffusal Blade', 1], ['Skull Basher', 1]]],
      ['LATE_GAME', 'Late game', [['Aghanim’s Scepter', 1], ['Abyssal Blade', 1], ['Swift Blink', 1]]]
    ]
  }
] as const;

async function seed(): Promise<void> {
  for (const hero of heroes) {
    await prisma.hero.upsert({
      where: { id: hero.id },
      create: {
        id: hero.id, name: hero.name, localizedName: hero.localizedName,
        primaryAttribute: hero.primaryAttribute, attackType: hero.attackType,
        complexity: hero.complexity, imageUrl: hero.imageUrl, lore: hero.lore,
        skillBuild: [...hero.skillBuild], strategy: hero.strategy,
        gameplayTips: [...hero.gameplayTips], guidePatch: patch,
        recommendationSource: communitySource
      },
      update: {
        name: hero.name, localizedName: hero.localizedName,
        primaryAttribute: hero.primaryAttribute, attackType: hero.attackType,
        complexity: hero.complexity, imageUrl: hero.imageUrl, lore: hero.lore,
        skillBuild: [...hero.skillBuild], strategy: hero.strategy,
        gameplayTips: [...hero.gameplayTips], guidePatch: patch,
        recommendationSource: communitySource
      }
    });

    await prisma.baseStats.upsert({
      where: { heroId: hero.id },
      create: { heroId: hero.id, ...hero.stats },
      update: hero.stats
    });

    for (const role of hero.roles) {
      await prisma.heroRole.upsert({
        where: { heroId_role: { heroId: hero.id, role } },
        create: { heroId: hero.id, role },
        update: {}
      });
    }

    for (const [orderIndex, ability] of hero.abilities.entries()) {
      const [id, name, description, abilityType, damageType, cooldown, manaCost, attributes] = ability;
      await prisma.ability.upsert({
        where: { id },
        create: { id, name, description, abilityType, damageType, cooldown, manaCost, attributes: attributes as Prisma.InputJsonValue, imageUrl: `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/${id}.png` },
        update: { name, description, abilityType, damageType, cooldown, manaCost, attributes: attributes as Prisma.InputJsonValue }
      });
      await prisma.heroAbility.upsert({
        where: { heroId_abilityId: { heroId: hero.id, abilityId: id } },
        create: { heroId: hero.id, abilityId: id, orderIndex },
        update: { orderIndex }
      });
    }

    for (const [tier, choice, description] of hero.talents) {
      await prisma.talent.upsert({
        where: { heroId_tier_choice: { heroId: hero.id, tier, choice } },
        create: { heroId: hero.id, tier, choice, description },
        update: { description }
      });
    }

    for (const [phase, label, items] of hero.builds) {
      const build = await prisma.heroBuild.upsert({
        where: { heroId_phase: { heroId: hero.id, phase } },
        create: { heroId: hero.id, phase, label, patch, source: communitySource },
        update: { label, patch, source: communitySource }
      });
      for (const [sortOrder, [name, quantity]] of items.entries()) {
        await prisma.buildItem.upsert({
          where: { buildId_sortOrder: { buildId: build.id, sortOrder } },
          create: { buildId: build.id, name, quantity, sortOrder },
          update: { name, quantity }
        });
      }
    }
  }
  console.log(`Seeded ${heroes.length} demo heroes for patch ${patch}.`);
}

seed()
  .catch((error: unknown) => {
    console.error('Database seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
