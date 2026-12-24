import type { Prisma } from '@prisma/client';

import { json, type NamedRow, type SrdIdOf, type Tx } from './lib';
import { rangerAtLevel20 } from './ranger';

import type { DemoHero } from '@/lib/schemas/demo-pack';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { DEMO_RULES } from '@/lib/server/demo/pack';
import { deriveClassApplication } from '@/lib/utils/characters/classes/application';
import { splitColumnView } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { GameClassData } from '@/types/classes';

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

async function classOf(tx: Tx, hero: DemoHero, ctx: HeroCtx) {
    const cls = CONTENT_RESOURCES.classes.toItem?.(
        await tx.gameClass.findUniqueOrThrow({
            where: { id: ctx.srdId('classes', hero.class) },
        })
    ) as GameClassData;

    const subclass = cls.subclasses.find((s) => s.name === hero.subclass);

    if (!subclass)
        throw new Error(`Missing subclass ${hero.subclass} of ${cls.name}.`);

    const entry = {
        classId: cls.id,
        subclassId: subclass.id,
        level: hero.level,
        choices:
            hero.choices === 'ranger-20'
                ? rangerAtLevel20(ctx.rangerSpells, ctx.srdId)
                : hero.choices,
    };

    const applied = deriveClassApplication(
        {
            rules: DEMO_RULES,
            maxLevel: ctx.maxLevel,
            entries: [entry],
            spellcastingAbility: hero.spellcastingAbility ?? null,
        },
        { [cls.id]: cls }
    );

    if (!applied.ok || !applied.data)
        throw new Error(
            `Could not derive the class progression of ${hero.name}.`
        );

    return { cls, entry, applied: applied.data };
}

export async function upsertHero(tx: Tx, hero: DemoHero, ctx: HeroCtx) {
    const { cls, entry, applied } = await classOf(tx, hero, ctx);

    const knownSpells = [
        ...(entry.choices.cantrips ?? []),
        ...(entry.choices['prepared-spells'] ?? []),
    ].map((pick) => pick.id);

    const data = heroRowData({
        campaignId: ctx.campaignId,
        controlledBy: ctx.userId,
        type: 'player',
        name: hero.name,
        class: applied.class,
        subclass: applied.subclass,
        classes: json([entry]),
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
        spellSlots: json(applied.spellSlots),
        knownSpells: json(knownSpells),
        proficiencies: json(cls.proficiencies),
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
