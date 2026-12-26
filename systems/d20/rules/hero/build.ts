import { proficiencyForLevel } from '../proficiency/level';
import { classAbilityGroups } from './class-groups';
import { classPools } from './class-pools';
import { heroClassEntries } from './entries';
import { withRecommendedScores } from './recommended-scores';
import { heroSlots } from './slots';
import { pickedSpellGrants } from './spell-grants';
import { fullSpellSlots } from './spell-slots';

import type {
    HeroBuild,
    HeroBuildInput,
    RuleSystemHeroBuild,
} from '@/lib/utils/rules/systems/types';
import { readChoiceList } from '@/systems/d20/rules/choices/definitions/read';
import { describeFeatPicks } from '@/systems/d20/rules/choices/describe';
import { walkOwners } from '@/systems/d20/rules/choices/engine';
import {
    backgroundOpenCount,
    pendingCount,
} from '@/systems/d20/rules/choices/pending';
import { d20BuildRefs } from '@/systems/d20/rules/choices/rows';
import { choiceSelections } from '@/systems/d20/rules/choices/selections/selections';
import {
    choicesStateOf,
    selectionNeedsFeats,
} from '@/systems/d20/rules/choices/state';
import { heroChoiceOwners } from '@/systems/d20/rules/choices/walk';
import { applyClassArmor } from '@/systems/d20/rules/classes/armor-class';
import { classSpellcastingAbility } from '@/systems/d20/rules/classes/derive';
import {
    classEntriesOf,
    d20ClassTable,
    resolveClassEntries,
} from '@/systems/d20/rules/classes/entries';
import { classSaveKeys, classSaves } from '@/systems/d20/rules/classes/saves';
import { previewScores } from '@/systems/d20/rules/quiz/preview-scores';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';
import type { ChoiceOwnerVisit } from '@/systems/d20/types/owners';
import type { ChoiceSelections } from '@/systems/d20/types/selections';

function picksOf(
    { character, race, refs }: HeroBuildInput,
    classes: ResolvedClassEntry[]
): Pick<HeroBuild, 'owners'> & { selections: ChoiceSelections | null } {
    const raceChoices = race ? readChoiceList(race.choices) : [];

    const classMode = classes.length > 0;

    if (raceChoices.length === 0 && !classMode)
        return { owners: [], selections: null };

    const state = choicesStateOf(character);

    const rows = d20BuildRefs(refs);

    const { level } = character;

    const choiceRace =
        race && raceChoices.length > 0
            ? { id: race.id, name: race.name, choices: raceChoices }
            : null;

    return {
        owners: heroChoiceOwners(
            { ...state, classes },
            { ...rows, race: choiceRace },
            { level, classMode }
        ),
        selections: choiceSelections({
            ...state,
            race: choiceRace,
            background: classMode
                ? (rows.backgroundsById?.[state.backgroundId ?? ''] ?? null)
                : null,
            classes,
            feats: classMode ? state.feats : [],
            featsById: rows.featsById,
            level,
        }),
    };
}

export const D20_HERO_BUILD: RuleSystemHeroBuild = {
    classEntries: (stored, classesById) =>
        classEntriesOf(stored, d20ClassTable(classesById)),
    pendingChoices(owners, refs) {
        const rows = d20BuildRefs({ classesById: {}, ...refs });

        const visits = walkOwners(owners as readonly ChoiceOwnerVisit[], rows);

        return {
            pending: pendingCount(visits, rows),
            backgroundOpen: backgroundOpenCount(visits, rows),
        };
    },
    describePicks: describeFeatPicks,
    readsFeats: (row) => selectionNeedsFeats(choicesStateOf(row), true),
    form: {
        suggestScores: withRecommendedScores,
        saves: classSaveKeys,
        slots: fullSpellSlots,
        scores: previewScores,
    },
    resolve(input) {
        const { character, race, refs, rules } = input;

        const entries = resolveClassEntries(
            heroClassEntries(character, rules),
            d20ClassTable(refs.classesById)
        );

        // rows whose class is gone from the library leave the hero on the flat columns
        const classes = entries.some((e) => e.class) ? entries : [];

        const classMode = classes.length > 0;

        const { owners, selections } = picksOf(input, classes);

        const { spellGrants, pools } = pickedSpellGrants(
            selections,
            proficiencyForLevel(character.level, rules.formulas)
        );

        return {
            classes,
            owners,
            selections,
            saves: classSaves(classes, character.savingThrows),
            spellcastingAbility: classMode
                ? classSpellcastingAbility(
                      classes,
                      character.spellcastingAbility
                  )
                : character.spellcastingAbility,
            slots: heroSlots(character, classes, race),
            pools: { ...classPools(classes), ...pools },
            abilityGroups: [
                ...classAbilityGroups(classes),
                ...(selections?.groups ?? []),
            ],
            spellGrants,
            ...(classMode && { finalize: applyClassArmor }),
        };
    },
};
