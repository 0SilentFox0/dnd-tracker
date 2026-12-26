import type { Prisma } from '@prisma/client';

import { json, type NamedRow, type SrdIdOf, type Tx } from './lib';
import { rangerAtLevel20 } from './ranger';

import type { DemoHero } from '@/lib/schemas/content/demo-pack';
import { DEMO_RULES } from '@/lib/server/demo/pack';
import { systemServerOf } from '@/lib/server/systems/registry';
import { splitColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

function heroRowData<T extends object>(data: T) {
    const characteristics = splitColumnView(
        data as Record<string, unknown>,
        ruleSystemOf(DEMO_RULES),
        undefined
    ).characteristics;

    return characteristics ? { ...data, characteristics } : data;
}

interface HeroCtx {
    campaignId: string;
    userId: string;
    maxLevel: number;
    srdId: SrdIdOf;
    rangerSpells: readonly NamedRow[];
}

export async function upsertHero(tx: Tx, hero: DemoHero, ctx: HeroCtx) {
    const choices =
        hero.choices === 'ranger-20'
            ? rangerAtLevel20(ctx.rangerSpells, ctx.srdId)
            : hero.choices;

    const built = await systemServerOf(DEMO_RULES).hero?.demoColumns?.(tx, {
        hero,
        choices,
        classId: ctx.srdId('classes', hero.class),
        rules: DEMO_RULES,
        maxLevel: ctx.maxLevel,
    });

    const knownSpells = [
        ...(choices.cantrips ?? []),
        ...(choices['prepared-spells'] ?? []),
    ].map((pick) => pick.id);

    const data = heroRowData({
        campaignId: ctx.campaignId,
        controlledBy: ctx.userId,
        type: 'player',
        name: hero.name,
        ...built,
        race: hero.race,
        background: hero.background,
        backgroundId: ctx.srdId('backgrounds', hero.background),
        level: hero.level,
        ...hero.scores,
        armorClass: hero.armorClass,
        initiative: hero.initiative,
        speed: 30,
        savingThrows: json(hero.savingThrows),
        skills: json(hero.skills),
        spellcastingAbility: hero.spellcastingAbility ?? null,
        knownSpells: json(knownSpells),
        languages: json(hero.languages),
        feats: json([]),
        backgroundChoices: json(hero.backgroundChoices),
        backgroundFeatPicks: json({}),
        raceChoices: json(hero.raceChoices ?? {}),
        status: 'active',
    });

    await tx.character.upsert({
        where: { id: hero.id },
        create: {
            id: hero.id,
            ...data,
        } as Prisma.CharacterUncheckedCreateInput,
        update: data as Prisma.CharacterUncheckedUpdateInput,
    });
}
