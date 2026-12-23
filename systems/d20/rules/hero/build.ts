import { proficiencyForLevel } from '../proficiency/level';
import { classAbilityGroups } from './class-groups';
import { heroClassEntries } from './entries';
import { heroSlots } from './slots';

import { classPools } from '@/lib/utils/abilities/class-columns';
import { readChoiceList } from '@/lib/utils/abilities/read';
import { buildCharacterSpellGrants } from '@/lib/utils/battle/participant/character-spell-grants';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { choiceSelections } from '@/lib/utils/characters/choices/selections';
import {
    type ChoiceOwnerVisit,
    forEachChoiceOwner,
} from '@/lib/utils/characters/choices/walk';
import { classSaves, classSpellcastingAbility } from '@/lib/utils/characters/classes';
import { applyClassArmor } from '@/lib/utils/characters/classes/armor-class';
import type {
    HeroBuildInput,
    RuleSystemHeroBuild,
} from '@/lib/utils/rules/systems/types';
import { resolveClassEntries } from '@/lib/utils/spells/class-slots';
import type { ResolvedClassEntry } from '@/types/classes';

function selectionsOf(
    { character, race, refs }: HeroBuildInput,
    classes: ResolvedClassEntry[]
) {
    const raceChoices = race ? readChoiceList(race.choices) : [];

    const classMode = classes.length > 0;

    if (raceChoices.length === 0 && !classMode) return null;

    const state = choicesStateOf(character);

    return choiceSelections({
        ...state,
        race:
            race && raceChoices.length > 0
                ? { id: race.id, name: race.name, choices: raceChoices }
                : null,
        background: classMode
            ? (refs.backgroundsById?.[state.backgroundId ?? ''] ?? null)
            : null,
        classes,
        feats: classMode ? state.feats : [],
        featsById: refs.featsById,
        level: character.level,
    });
}

export const D20_HERO_BUILD: RuleSystemHeroBuild = {
    choiceOwners(state, refs, { level }) {
        const owners: ChoiceOwnerVisit[] = [];

        forEachChoiceOwner(state, refs, (owner) => owners.push(owner), {
            level,
            classMode: true,
        });

        return owners;
    },
    resolve(input) {
        const { character, race, refs, rules } = input;

        const entries = resolveClassEntries(
            heroClassEntries(character, rules),
            refs.classesById
        );

        // rows whose class is gone from the library leave the hero on the flat columns
        const classes = entries.some((e) => e.class) ? entries : [];

        const classMode = classes.length > 0;

        const selections = selectionsOf(input, classes);

        const { grants, pools } = buildCharacterSpellGrants({
            selections,
            artifactRows: [],
            consumables: [],
            proficiencyBonus: proficiencyForLevel(
                character.level,
                rules.formulas
            ),
        });

        return {
            classes,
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
            spellGrants: grants,
            ...(classMode && { finalize: applyClassArmor }),
        };
    },
};
