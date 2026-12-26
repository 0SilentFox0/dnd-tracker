import { applyClasses } from './apply-classes';
import { levelColumns, tableSlots } from './level-columns';
import { loadRaceProgression, raceProgression } from './race-slots';
import { resolveCharacterChoices } from './resolve-choices';
import { subclassColumn } from './subclass-column';

import 'server-only';
import {
    assertNotInActiveBattle,
    ContentError,
} from '@/lib/server/systems/kit';
import type {
    HeroColumns,
    HeroPatchInput,
    SystemHeroServer,
} from '@/lib/server/systems/types';
import { toInputJson } from '@/lib/utils/common/records/json';
import { mergeBackground } from '@/systems/d20/rules/backgrounds/selection';
import {
    choicesStateOf,
    keepStoredPicks,
} from '@/systems/d20/rules/choices/state';
import type { ClassesApplied } from '@/systems/d20/rules/classes/application';
import { keepSpentSlots } from '@/systems/d20/rules/hero/class-slots';
import type { SpellSlots } from '@/systems/d20/rules/hero/spell-slots';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';

async function classesOf(
    { campaign, data, current, db }: HeroPatchInput,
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
        db,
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

const classColumns = (
    applied: ClassesApplied,
    { data, current }: HeroPatchInput
): HeroColumns => ({
    level: applied.level,
    class: applied.class,
    ...subclassColumn(
        applied.subclass,
        choicesStateOf(current).classes,
        applied.classes,
        data.subclass
    ),
    spellSlots: toInputJson(
        keepSpentSlots(
            applied.spellSlots,
            data.spellSlots ?? current.spellSlots
        )
    ),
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

    const race = await loadRaceProgression(
        campaign.id,
        data.race ?? current.race,
        db
    );

    const { spellSlots, ...scores } = levelColumns({
        current,
        data,
        campaign,
        race,
        rng,
    });

    const slots = leavesClasses
        ? tableSlots(
              level,
              (data.spellSlots ?? current.spellSlots) as SpellSlots | null,
              raceProgression(race),
              campaign.maxLevel
          )
        : spellSlots;

    return { ...scores, ...(slots && { spellSlots: toInputJson(slots) }) };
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

    await assertNotInActiveBattle(campaign.id, [current.id], undefined, db);

    const before = choicesStateOf(current);

    const {
        strength,
        dexterity,
        constitution,
        intelligence,
        wisdom,
        charisma,
    } = { ...current, ...changed };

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

const sentColumns = (data: HeroPatchInput['data']): HeroColumns => ({
    ...(data.spellcastingAbility !== undefined && {
        spellcastingAbility: data.spellcastingAbility,
    }),
    ...(data.spellSlots && { spellSlots: toInputJson(data.spellSlots) }),
});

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
        ? classColumns(applied, input)
        : await flatColumns(input, leavesClasses);

    return {
        ...sentColumns(data),
        ...(entries && { classes: toInputJson(entries) }),
        ...changed,
        ...(await backgroundColumns(input, entries, changed)),
    };
};
