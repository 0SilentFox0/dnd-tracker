import 'server-only';
import { prisma } from '@/lib/db';
import { applyClasses } from '@/lib/server/characters/apply-classes';
import { resolveCharacterChoices } from '@/lib/server/characters/choices/resolve-choices';
import {
    buildCharacterUpdateData,
    tableSlots,
} from '@/lib/server/characters/core/build-character-update-data';
import { ContentError } from '@/lib/server/content/errors';
import type {
    HeroColumns,
    HeroPatchInput,
    SystemHeroServer,
} from '@/lib/server/systems/types';
import { mergeBackground } from '@/lib/utils/backgrounds/selection';
import {
    choicesStateOf,
    keepStoredPicks,
} from '@/lib/utils/characters/choices/picks';
import type { ClassesApplied } from '@/lib/utils/characters/classes/application';
import { fromJson, toInputJson } from '@/lib/utils/common/json';
import type { SpellSlots } from '@/lib/utils/spells/spell-slots';
import type { CharacterClassEntry } from '@/types/classes';
import type { SpellSlotProgression } from '@/types/races';

async function classesOf(
    { campaign, data, current }: HeroPatchInput,
    entries: CharacterClassEntry[] | undefined
): Promise<ClassesApplied | null> {
    if (!entries) return null;

    const applied = await applyClasses({
        campaignId: campaign.id,
        rules: campaign.rules,
        maxLevel: campaign.maxLevel,
        entries,
        spellcastingAbility:
            data.spellcastingAbility ?? current.spellcastingAbility,
    });

    if (!applied.ok)
        throw new ContentError(
            applied.error,
            applied.status,
            undefined,
            applied.params
        );

    return applied.data;
}

const classColumns = (applied: ClassesApplied): HeroColumns => ({
    level: applied.level,
    class: applied.class,
    subclass: applied.subclass,
    spellSlots: toInputJson(applied.spellSlots),
    ...(applied.spellcastingAbility && {
        spellcastingAbility: applied.spellcastingAbility,
    }),
});

/** A hero without classes lives by the slot table of the race; leaving the classes brings it back */
async function flatColumns(
    { campaign, data, current, db, rng }: HeroPatchInput,
    leavesClasses: boolean
): Promise<HeroColumns> {
    const level = data.level ?? current.level;

    if (level === current.level && !leavesClasses) return {};

    const race = await (db ?? prisma).race.findFirst({
        where: { campaignId: campaign.id, name: data.race ?? current.race },
        select: { spellSlotProgression: true },
    });

    const { abilityScores, spellSlots } = buildCharacterUpdateData({
        character: current,
        data,
        campaign,
        race,
        rng,
    });

    const slots = leavesClasses
        ? tableSlots(
              level,
              (data.spellSlots ?? current.spellSlots) as SpellSlots | null,
              Array.isArray(race?.spellSlotProgression)
                  ? fromJson<SpellSlotProgression[]>(race.spellSlotProgression)
                  : null,
              campaign.maxLevel
          )
        : spellSlots;

    return {
        ...abilityScores,
        ...(slots && { spellSlots: toInputJson(slots) }),
    };
}

async function backgroundColumns(
    { campaign, data, current, isDM, db }: HeroPatchInput,
    entries: CharacterClassEntry[] | undefined,
    changed: HeroColumns
): Promise<HeroColumns> {
    if (
        data.backgroundId === undefined &&
        data.backgroundChoices === undefined &&
        data.backgroundFeatPicks === undefined
    )
        return {};

    const before = choicesStateOf(current);

    const { strength, dexterity, constitution, intelligence, wisdom, charisma } =
        { ...current, ...changed };

    const choices = await resolveCharacterChoices({
        db,
        campaignId: campaign.id,
        rules: campaign.rules,
        isDM,
        character: {
            race: current.race,
            skills: current.skills,
            level: changed.level ?? data.level ?? current.level,
            strength,
            dexterity,
            constitution,
            intelligence,
            wisdom,
            charisma,
        },
        before,
        after: {
            ...before,
            ...mergeBackground(before, data),
            classes: entries ?? before.classes,
        },
    });

    if (!choices.ok) throw choices.error;

    return choices.fields;
}

export const patchHero: SystemHeroServer['onPatch'] = async (input) => {
    const { data, current } = input;

    const entries = data.classes
        ? keepStoredPicks(data.classes, current.classes)
        : undefined;

    const applied = await classesOf(input, entries);

    const leavesClasses =
        !!entries &&
        !applied &&
        Array.isArray(current.classes) &&
        current.classes.length > 0;

    const changed = applied
        ? classColumns(applied)
        : await flatColumns(input, leavesClasses);

    return {
        ...(entries && { classes: toInputJson(entries) }),
        ...changed,
        ...(await backgroundColumns(input, entries, changed)),
    };
};
