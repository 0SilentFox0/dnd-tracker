import { loadChoiceRefs } from '../hero/choice-refs';
import { characterClassMode } from '../hero/resolve-choices';

import 'server-only';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { HERO_ARCHETYPE_KEYS } from '@/lib/constants/hero-archetypes';
import type { DraftEditRow } from '@/lib/server/systems/types';
import {
    abilityPicksOf,
    abilityScoreDelta,
} from '@/systems/d20/rules/choices/ability';
import { storedClassSkills } from '@/systems/d20/rules/choices/class-skills';
import {
    choicesStateOf,
    storedDraftChoices,
} from '@/lib/utils/characters/choices';
import { visitPicks } from '@/systems/d20/rules/choices/walk';
import { draftIdentity } from '@/lib/utils/characters/draft-identity';
import { validateAbilityScores } from '@/lib/utils/characters/generate';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { DraftInput } from '@/types/characters';

type DraftEditInitial = Pick<DraftInput, 'choices' | 'classSkills'> & {
    scores: Record<AbilityKey, number>;
};

type DraftRow = {
    backgroundId?: string | null;
    backgroundChoices?: unknown;
    backgroundFeatPicks?: unknown;
    campaignId: string;
    race: string;
    raceChoices: unknown;
    feats: unknown;
    classes: unknown;
    skills: unknown;
} & Record<AbilityKey, number>;

/** The draft form shows base scores: stored ones already include peak gains, and the server would add them again on save. */
export async function draftEditInitial(
    row: DraftRow,
    rules: Ruleset
): Promise<DraftEditInitial> {
    const stored = Object.fromEntries(
        ABILITY_KEYS.map((k) => [k, row[k]])
    ) as Record<AbilityKey, number>;

    const state = choicesStateOf(row);

    const classId = state.classes[0]?.classId;

    const choices = storedDraftChoices(row, row.race, classId);

    if (!choices && !classId) return { choices, scores: stored };

    const classMode = characterClassMode(rules, state.classes);

    const refs = await loadChoiceRefs(row.campaignId, row.race, {
        classMode,
        backgroundIds: [state.backgroundId],
    });

    const delta = abilityScoreDelta(
        [],
        abilityPicksOf(visitPicks(state, refs, { level: 1, classMode }))
    );

    return {
        choices,
        classSkills: storedClassSkills(row.skills, refs.classesById[classId]),
        scores: Object.fromEntries(
            ABILITY_KEYS.map((k) => [k, stored[k] - (delta[k] ?? 0)])
        ) as Record<AbilityKey, number>,
    };
}

/** The whole player quiz of a pending draft */
export async function draftInitial(
    row: DraftEditRow,
    rules: Ruleset
): Promise<DraftInput> {
    const { choices, classSkills, scores } = await draftEditInitial(row, rules);

    return {
        ...draftIdentity(row),
        race: row.race,
        class: row.class,
        classId: choicesStateOf(row).classes[0]?.classId,
        archetype:
            HERO_ARCHETYPE_KEYS.find((k) => k === row.archetype) ?? 'warrior',
        method: validateAbilityScores(scores, 'standard')
            ? 'standard'
            : validateAbilityScores(scores, 'pointBuy')
              ? 'pointBuy'
              : 'rolled',
        ...scores,
        ...(choices && { choices }),
        classSkills,
        primaryAbility: ABILITY_KEYS.find((k) => k === row.primaryAbility),
    };
}
