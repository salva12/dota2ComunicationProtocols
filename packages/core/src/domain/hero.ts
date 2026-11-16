export type PrimaryAttribute = 'STRENGTH' | 'AGILITY' | 'INTELLIGENCE' | 'UNIVERSAL';
export type AttackType = 'MELEE' | 'RANGED';
export type BuildPhase = 'STARTING' | 'EARLY_GAME' | 'CORE' | 'SITUATIONAL' | 'LATE_GAME';

export interface BaseStats {
  health: number;
  mana: number;
  armor: number;
  attackDamageMin: number;
  attackDamageMax: number;
  strength: number;
  agility: number;
  intelligence: number;
  movementSpeed: number;
  attackRange: number;
}

export interface Ability {
  id: string;
  name: string;
  description: string;
  abilityType: string;
  damageType: string;
  cooldown: string;
  manaCost: string;
  attributes: Record<string, string>;
  imageUrl: string;
}

export interface Talent {
  id: number;
  tier: number;
  choice: string;
  description: string;
}

export interface BuildItem {
  name: string;
  quantity: number;
  notes: string | null;
  sortOrder: number;
}

export interface HeroBuild {
  phase: BuildPhase;
  label: string;
  patch: string;
  source: string;
  items: BuildItem[];
}

export interface Hero {
  id: number;
  name: string;
  localizedName: string;
  primaryAttribute: PrimaryAttribute;
  attackType: AttackType;
  roles: string[];
  complexity: number;
  imageUrl: string;
  lore: string;
  baseStats: BaseStats | null;
  abilities: Ability[];
  talents: Talent[];
  skillBuild: string[];
  builds: HeroBuild[];
  strategy: string;
  gameplayTips: string[];
  guidePatch: string;
  recommendationSource: string;
}
