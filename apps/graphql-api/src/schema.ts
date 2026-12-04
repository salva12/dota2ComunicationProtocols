export const typeDefs = `
  type Query {
    heroes: [Hero!]!
    hero(id: Int!): Hero
    benchmarkHero(id: Int!, scenario: BenchmarkScenario!): Hero
  }

  enum BenchmarkScenario {
    IN_MEMORY
    POSTGRES
  }

  type Hero {
    id: Int!
    name: String!
    localizedName: String!
    primaryAttribute: String!
    attackType: String!
    roles: [String!]!
    complexity: Int!
    imageUrl: String!
    lore: String!
    baseStats: BaseStats
    abilities: [Ability!]!
    talents: [Talent!]!
    skillBuild: [String!]!
    builds: [HeroBuild!]!
    strategy: String!
    gameplayTips: [String!]!
    guidePatch: String!
    recommendationSource: String!
  }

  type BaseStats {
    health: Int!
    mana: Int!
    armor: Float!
    attackDamageMin: Int!
    attackDamageMax: Int!
    strength: Float!
    agility: Float!
    intelligence: Float!
    movementSpeed: Int!
    attackRange: Int!
  }

  type Ability {
    id: ID!
    name: String!
    description: String!
    abilityType: String!
    damageType: String!
    cooldown: String!
    manaCost: String!
    attributes: [AbilityAttribute!]!
    imageUrl: String!
  }

  type AbilityAttribute {
    key: String!
    value: String!
  }

  type Talent {
    id: Int!
    tier: Int!
    choice: String!
    description: String!
  }

  type HeroBuild {
    phase: String!
    label: String!
    patch: String!
    source: String!
    items: [BuildItem!]!
  }

  type BuildItem {
    name: String!
    quantity: Int!
    notes: String
    sortOrder: Int!
  }
`;

export const resolvers = {
  Ability: {
    attributes: (ability: { attributes: Record<string, string> }) =>
      Object.entries(ability.attributes).map(([key, value]) => ({ key, value }))
  }
};
