import { describe, expect, it } from 'vitest';

import { featsById, refs, sorcerer } from './fixtures';

import { choicesStateOf } from '@/systems/d20/rules/choices/state';
import { heroChoiceOwners } from '@/systems/d20/rules/choices/walk';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';

const sage: BackgroundData = {
    id: 'bg',
    name: 'Sage',
    icon: null,
    description: null,
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: 'f-mi',
    equipmentText: null,
    choices: [],
};

const stored = {
    raceChoices: { 'elven-lineage': [{ id: 'drow' }] },
    backgroundId: 'bg',
    backgroundChoices: {},
    backgroundFeatPicks: { cantrips: [{ id: 'sp-guidance' }] },
    classes: [{ classId: sorcerer.id, level: 5 }],
    feats: [{ id: 'f-alert', source: 'dm' }],
};

const ownersOf = (classMode: boolean) =>
    heroChoiceOwners(
        choicesStateOf(stored),
        { ...refs, featsById, backgroundsById: { bg: sage } },
        { level: 5, classMode }
    );

describe('heroChoiceOwners', () => {
    it('a stored row keeps the paths its picks, grants and abilities are saved under', () =>
        expect(ownersOf(true).map((o) => [o.path, o.legacyPath])).toEqual([
            ['raceChoices', 'race'],
            ['backgroundChoices', 'background:bg'],
            ['backgroundFeatPicks', 'background:bg:feat:f-mi'],
            [`classes.${sorcerer.id}`, `class:${sorcerer.id}`],
            ['feats.0', 'feat:0'],
        ]));

    it('only the class says how high its spell choices reach', () =>
        expect(ownersOf(true).map((o) => o.maxSlotLevel)).toEqual([
            undefined,
            undefined,
            undefined,
            3,
            undefined,
        ]));

    it('without classes only the race offers picks', () =>
        expect(ownersOf(false).map((o) => o.path)).toEqual(['raceChoices']));
});
