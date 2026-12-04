import type { Hero } from './hero.js';

export const benchmarkHero: Hero = {
  id: 2,
  name: 'Axe',
  localizedName: 'Axe',
  primaryAttribute: 'STRENGTH',
  attackType: 'MELEE',
  roles: ['Carry', 'Disabler', 'Durable', 'Initiator'],
  complexity: 1,
  imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/axe.png',
  lore: 'A fearless frontline warrior who thrives in the middle of a fight and punishes enemies for attacking.',
  baseStats: {
    health: 670,
    mana: 291,
    armor: 2,
    attackDamageMin: 49,
    attackDamageMax: 53,
    strength: 25,
    agility: 20,
    intelligence: 18,
    movementSpeed: 310,
    attackRange: 150
  },
  abilities: [
    {
      id: 'axe_call',
      name: 'Berserker’s Call',
      description: 'Axe taunts nearby enemy units, forcing them to attack him.',
      abilityType: 'Active',
      damageType: 'Physical',
      cooldown: '16/14/12/10',
      manaCost: '80/90/100/110',
      attributes: { radius: '300', bonusArmor: '12/13/14/15' },
      imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/axe_call.png'
    },
    {
      id: 'axe_hunger',
      name: 'Battle Hunger',
      description: 'Afflicts an enemy with a damage-over-time debuff that slows them until they kill a unit.',
      abilityType: 'Active',
      damageType: 'Physical',
      cooldown: '20/15/10/5',
      manaCost: '50/60/70/80',
      attributes: { duration: '12', movementSlow: '12%' },
      imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/axe_hunger.png'
    },
    {
      id: 'axe_spin',
      name: 'Counter Helix',
      description: 'When attacked, Axe has a chance to spin and deal damage to nearby enemies.',
      abilityType: 'Passive',
      damageType: 'Pure',
      cooldown: '0.3',
      manaCost: '0',
      attributes: { radius: '275', damage: '60/100/140/180' },
      imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/axe_spin.png'
    },
    {
      id: 'axe_culling',
      name: 'Culling Blade',
      description: 'Executes an enemy hero below the health threshold; a successful kill refreshes its cooldown.',
      abilityType: 'Active',
      damageType: 'Pure',
      cooldown: '100/85/70',
      manaCost: '100/125/150',
      attributes: { killThreshold: '250/350/450' },
      imageUrl: 'https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/axe_culling.png'
    }
  ],
  talents: [
    { id: 1, tier: 10, choice: 'Left', description: '+8 Strength' },
    { id: 2, tier: 10, choice: 'Right', description: '+6 Armor' },
    { id: 3, tier: 15, choice: 'Left', description: '+25 Movement Speed' },
    { id: 4, tier: 15, choice: 'Right', description: '+150 Berserker’s Call AoE' },
    { id: 5, tier: 20, choice: 'Left', description: '+100 Culling Blade Kill Threshold' },
    { id: 6, tier: 20, choice: 'Right', description: '+8 Counter Helix Damage' }
  ],
  skillBuild: [
    'Berserker’s Call',
    'Counter Helix',
    'Counter Helix',
    'Battle Hunger',
    'Counter Helix',
    'Culling Blade'
  ],
  builds: [
    {
      phase: 'CORE',
      label: 'Core items',
      patch: '7.39c',
      source: 'Community demo guide; not an official Valve recommendation',
      items: [
        { name: 'Blink Dagger', quantity: 1, notes: null, sortOrder: 0 },
        { name: 'Blade Mail', quantity: 1, notes: null, sortOrder: 1 },
        { name: 'Phase Boots', quantity: 1, notes: null, sortOrder: 2 }
      ]
    },
    {
      phase: 'EARLY_GAME',
      label: 'Early game',
      patch: '7.39c',
      source: 'Community demo guide; not an official Valve recommendation',
      items: [
        { name: 'Boots of Speed', quantity: 1, notes: null, sortOrder: 0 },
        { name: 'Magic Wand', quantity: 1, notes: null, sortOrder: 1 },
        { name: 'Ring of Health', quantity: 1, notes: null, sortOrder: 2 }
      ]
    },
    {
      phase: 'LATE_GAME',
      label: 'Late game',
      patch: '7.39c',
      source: 'Community demo guide; not an official Valve recommendation',
      items: [
        { name: 'Heart of Tarrasque', quantity: 1, notes: null, sortOrder: 0 },
        { name: 'Overwhelming Blink', quantity: 1, notes: null, sortOrder: 1 },
        { name: 'Aghanim’s Scepter', quantity: 1, notes: null, sortOrder: 2 }
      ]
    },
    {
      phase: 'SITUATIONAL',
      label: 'Situational items',
      patch: '7.39c',
      source: 'Community demo guide; not an official Valve recommendation',
      items: [
        { name: 'Black King Bar', quantity: 1, notes: null, sortOrder: 0 },
        { name: 'Lotus Orb', quantity: 1, notes: null, sortOrder: 1 },
        { name: 'Heaven’s Halberd', quantity: 1, notes: null, sortOrder: 2 }
      ]
    },
    {
      phase: 'STARTING',
      label: 'Starting items',
      patch: '7.39c',
      source: 'Community demo guide; not an official Valve recommendation',
      items: [
        { name: 'Tango', quantity: 1, notes: null, sortOrder: 0 },
        { name: 'Quelling Blade', quantity: 1, notes: null, sortOrder: 1 },
        { name: 'Gauntlets of Strength', quantity: 2, notes: null, sortOrder: 2 }
      ]
    }
  ],
  strategy: 'Take space early, initiate with Berserker’s Call, and use Culling Blade to secure low-health targets.',
  gameplayTips: [
    'Blink into multiple enemies before using Berserker’s Call.',
    'Counter Helix damage is physical; use armor reduction to amplify it.'
  ],
  guidePatch: '7.39c',
  recommendationSource: 'Community demo guide; not an official Valve recommendation'
};
