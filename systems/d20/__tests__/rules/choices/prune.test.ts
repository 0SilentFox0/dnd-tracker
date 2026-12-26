import { describe, expect, it } from 'vitest';

import { empty, refs, rogue, sorcerer } from './fixtures';

import {
    pruneFormChoices,
    prunePicks,
} from '@/systems/d20/rules/choices/walk';
import type { Choice } from '@/systems/d20/types/choices';

describe('prunePicks', () => {
    it('drops unknown choices, options, feats and spells; keeps valid picks', () => {
        const { state, dropped } = prunePicks(
            {
                ...empty,
                raceChoices: {
                    'elven-lineage': [{ id: 'ghost' }, { id: 'drow' }],
                    gone: [{ id: 'x' }],
                },
                classes: [
                    {
                        classId: sorcerer.id,
                        level: 4,
                        choices: {
                            cantrips: [
                                { id: 'sp-firebolt' },
                                { id: 'sp-deleted' },
                            ],
                            'ability-score-improvement-4': [{ id: 'f-gone' }],
                        },
                    },
                ],
                feats: [
                    { id: 'f-gone', source: 'dm' },
                    { id: 'f-alert', source: 'origin' },
                ],
            },
            refs
        );

        expect(state.raceChoices).toEqual({
            'elven-lineage': [{ id: 'drow' }],
        });
        expect(state.classes[0].choices).toEqual({
            cantrips: [{ id: 'sp-firebolt' }],
        });
        expect(state.feats).toEqual([{ id: 'f-alert', source: 'origin' }]);
        expect(dropped).toBe(5);
    });
});

describe('prunePicks of a hero being created', () => {
    const pick = (id: string, extra: Partial<Choice>): Choice => ({
        id,
        label: id,
        level: 1,
        count: 1,
        kind: 'option',
        options: ['a', 'b', 'c'].map((o) => ({
            id: o,
            name: o,
            abilities: [],
        })),
        ...extra,
    });

    const cls = {
        ...rogue,
        id: 'fighter',
        subclasses: [],
        features: [
            {
                ...rogue.features[0],
                choices: [
                    pick('kit', { atCreation: true }),
                    pick('mastery', { count: 2 }),
                    pick('late', { level: 4 }),
                ],
            },
        ],
    };

    const choices = {
        kit: [{ id: 'a' }],
        mastery: [{ id: 'ghost' }, { id: 'a' }, { id: 'b' }, { id: 'c' }],
        late: [{ id: 'a' }],
    };

    const pruned = (hero?: { level: number }) =>
        prunePicks(
            { ...empty, classes: [{ classId: 'fighter', level: 1, choices }] },
            { ...refs, classesById: { fighter: cls } },
            hero
        ).state.classes[0].choices;

    it('drops what a lowered level no longer allows, the kit stays', () => {
        expect(pruned({ level: 1 })).toEqual({
            kit: [{ id: 'a' }],
            mastery: [{ id: 'a' }, { id: 'b' }],
        });
    });

    it('keeps every known pick when no level is given', () => {
        expect(pruned()).toEqual({
            ...choices,
            mastery: choices.mastery.slice(1),
        });
    });
});

describe('pruneFormChoices', () => {
    it('drops picks of the previous race before submit', () => {
        const form = {
            basicInfo: { classes: [] },
            choices: {
                raceChoices: {
                    'old-race-choice': [{ id: 'x' }],
                    'elven-lineage': [{ id: 'drow' }],
                },
                feats: [],
            },
        };

        expect(pruneFormChoices(form, refs).choices?.raceChoices).toEqual({
            'elven-lineage': [{ id: 'drow' }],
        });
    });

    it('returns the form untouched when nothing was picked', () => {
        const form = { basicInfo: {} };

        expect(pruneFormChoices(form, refs)).toBe(form);
    });
});
