import { takeOwner } from './owners';

import { textRef } from '@/lib/utils/battle/kit';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { forEachChoiceOwner } from '@/systems/d20/rules/choices/walk';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoiceRace, FeatData } from '@/systems/d20/types/choices';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';
import type { ChoiceSelections } from '@/systems/d20/types/selections';
import type { AbilitySource, DerivedAbility } from '@/types/abilities';
import type { CharacterFeat, Picks } from '@/types/characters/picks';

export interface SelectionInput {
    background?: BackgroundData | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    race: ChoiceRace | null;
    raceChoices: Picks;
    classes: readonly ResolvedClassEntry[];
    feats: readonly CharacterFeat[];
    featsById: Readonly<Record<string, FeatData>>;
    level: number;
}

const uniqueBy = <T>(list: T[], key: (item: T) => string): T[] => {
    const seen = new Set<string>();

    return list.filter((item) => {
        const k = key(item);

        if (seen.has(k)) return false;

        seen.add(k);

        return true;
    });
};

const PICKED_SKILLS: AbilitySource = {
    type: 'character',
    id: 'choices',
    name: 'choices',
    label: textRef('abilityText.derived.choices.source'),
};

const skillFlagAbility = (
    list: 'skills' | 'expertise',
    skills: SkillKey[]
): DerivedAbility => ({
    id: `choice-${list}`,
    name: `choice-${list}`,
    label: textRef(`abilityText.derived.choices.${list}`),
    trigger: { event: 'passive' },
    effects: [
        {
            kind: 'flag',
            flag: list === 'skills' ? 'skillProficiency' : 'skillExpertise',
            skills,
        },
    ],
});

function settle(out: ChoiceSelections): ChoiceSelections {
    out.skills = [...new Set(out.skills)];
    out.expertise = [...new Set(out.expertise)];
    out.spells = uniqueBy(out.spells, (x) => x.spellId);
    out.spellGrants = uniqueBy(out.spellGrants, (x) => x.sourceKey);

    for (const list of ['skills', 'expertise'] as const)
        if (out[list].length > 0)
            out.groups.push({
                source: PICKED_SKILLS,
                abilities: [skillFlagAbility(list, out[list])],
            });

    return out;
}

export function choiceSelections(input: SelectionInput): ChoiceSelections {
    const { background, classes, featsById, level, race } = input;

    const out: ChoiceSelections = {
        groups: [],
        skills: [],
        expertise: [],
        spells: [],
        spellGrants: [],
        slotSpells: [],
        spellAbility: {},
        feats: [],
        options: [],
        lineage: null,
    };

    forEachChoiceOwner(
        {
            raceChoices: input.raceChoices,
            backgroundId: background?.id,
            backgroundChoices: input.backgroundChoices,
            backgroundFeatPicks: input.backgroundFeatPicks,
            classes,
            feats: input.feats,
        },
        {
            race,
            classesById: Object.fromEntries(
                classes.flatMap((e) => (e.class ? [[e.classId, e.class]] : []))
            ),
            featsById,
            backgroundsById: background ? { [background.id]: background } : {},
        },
        (visit) => takeOwner({ out, level, featsById }, visit),
        { level, classMode: true }
    );

    return settle(out);
}
