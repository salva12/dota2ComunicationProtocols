CREATE TYPE "PrimaryAttribute" AS ENUM ('STRENGTH', 'AGILITY', 'INTELLIGENCE', 'UNIVERSAL');
CREATE TYPE "AttackType" AS ENUM ('MELEE', 'RANGED');
CREATE TYPE "BuildPhase" AS ENUM ('STARTING', 'EARLY_GAME', 'CORE', 'SITUATIONAL', 'LATE_GAME');

CREATE TABLE "Hero" (
  "id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "localizedName" TEXT NOT NULL,
  "primaryAttribute" "PrimaryAttribute" NOT NULL,
  "attackType" "AttackType" NOT NULL,
  "complexity" INTEGER NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "lore" TEXT NOT NULL,
  "skillBuild" JSONB NOT NULL,
  "strategy" TEXT NOT NULL,
  "gameplayTips" JSONB NOT NULL,
  "guidePatch" TEXT NOT NULL,
  "recommendationSource" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Hero_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BaseStats" (
  "heroId" INTEGER NOT NULL,
  "health" INTEGER NOT NULL,
  "mana" INTEGER NOT NULL,
  "armor" DOUBLE PRECISION NOT NULL,
  "attackDamageMin" INTEGER NOT NULL,
  "attackDamageMax" INTEGER NOT NULL,
  "strength" DOUBLE PRECISION NOT NULL,
  "agility" DOUBLE PRECISION NOT NULL,
  "intelligence" DOUBLE PRECISION NOT NULL,
  "movementSpeed" INTEGER NOT NULL,
  "attackRange" INTEGER NOT NULL,
  CONSTRAINT "BaseStats_pkey" PRIMARY KEY ("heroId")
);
CREATE TABLE "Ability" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "abilityType" TEXT NOT NULL,
  "damageType" TEXT NOT NULL,
  "cooldown" TEXT NOT NULL,
  "manaCost" TEXT NOT NULL,
  "attributes" JSONB NOT NULL,
  "imageUrl" TEXT NOT NULL,
  CONSTRAINT "Ability_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "HeroAbility" (
  "heroId" INTEGER NOT NULL,
  "abilityId" TEXT NOT NULL,
  "orderIndex" INTEGER NOT NULL,
  CONSTRAINT "HeroAbility_pkey" PRIMARY KEY ("heroId", "abilityId")
);
CREATE TABLE "Talent" (
  "id" SERIAL NOT NULL,
  "heroId" INTEGER NOT NULL,
  "tier" INTEGER NOT NULL,
  "choice" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  CONSTRAINT "Talent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "HeroBuild" (
  "id" SERIAL NOT NULL,
  "heroId" INTEGER NOT NULL,
  "phase" "BuildPhase" NOT NULL,
  "label" TEXT NOT NULL,
  "patch" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  CONSTRAINT "HeroBuild_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BuildItem" (
  "id" SERIAL NOT NULL,
  "buildId" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "notes" TEXT,
  "sortOrder" INTEGER NOT NULL,
  CONSTRAINT "BuildItem_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "HeroRole" (
  "heroId" INTEGER NOT NULL,
  "role" TEXT NOT NULL,
  CONSTRAINT "HeroRole_pkey" PRIMARY KEY ("heroId", "role")
);

CREATE UNIQUE INDEX "Hero_name_key" ON "Hero"("name");
CREATE INDEX "Hero_primaryAttribute_idx" ON "Hero"("primaryAttribute");
CREATE INDEX "HeroAbility_abilityId_idx" ON "HeroAbility"("abilityId");
CREATE UNIQUE INDEX "HeroAbility_heroId_orderIndex_key" ON "HeroAbility"("heroId", "orderIndex");
CREATE UNIQUE INDEX "Talent_heroId_tier_choice_key" ON "Talent"("heroId", "tier", "choice");
CREATE INDEX "Talent_heroId_tier_idx" ON "Talent"("heroId", "tier");
CREATE UNIQUE INDEX "HeroBuild_heroId_phase_key" ON "HeroBuild"("heroId", "phase");
CREATE INDEX "HeroBuild_heroId_idx" ON "HeroBuild"("heroId");
CREATE UNIQUE INDEX "BuildItem_buildId_sortOrder_key" ON "BuildItem"("buildId", "sortOrder");
CREATE INDEX "HeroRole_role_idx" ON "HeroRole"("role");

ALTER TABLE "BaseStats" ADD CONSTRAINT "BaseStats_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HeroAbility" ADD CONSTRAINT "HeroAbility_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HeroAbility" ADD CONSTRAINT "HeroAbility_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "Ability"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Talent" ADD CONSTRAINT "Talent_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HeroBuild" ADD CONSTRAINT "HeroBuild_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BuildItem" ADD CONSTRAINT "BuildItem_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "HeroBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HeroRole" ADD CONSTRAINT "HeroRole_heroId_fkey" FOREIGN KEY ("heroId") REFERENCES "Hero"("id") ON DELETE CASCADE ON UPDATE CASCADE;
