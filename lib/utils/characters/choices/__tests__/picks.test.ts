import { describe, expect, it } from 'vitest';

import {
    choicesBodyOf,
    choicesStateOf,
    keepStoredPicks,
    selectionNeedsFeats,
} from '@/lib/utils/characters/choices/picks';

describe('picks helpers', () => {
    it('choicesStateOf reads all three columns tolerantly', () => {
        expect(
            choicesStateOf({
                raceChoices: { a: [{ id: 'x' }] },
                feats: [{ id: 'f', source: 'dm' }],
                classes: [
                    { classId: 'c', level: 2, choices: { m: [{ id: 'q' }] } },
                    { bad: 1 },
                ],
            })
        ).toEqual({
            raceChoices: { a: [{ id: 'x' }] },
            feats: [{ id: 'f', source: 'dm' }],
            classes: [
                { classId: 'c', level: 2, choices: { m: [{ id: 'q' }] } },
            ],
        });
        expect(choicesStateOf({})).toEqual({
            raceChoices: {},
            feats: [],
            classes: [],
        });
    });

    it('keepStoredPicks ignores incoming picks and keeps the stored ones by classId', () => {
        const stored = [
            { classId: 'c', level: 3, choices: { m: [{ id: 'q' }] } },
        ];

        expect(
            keepStoredPicks(
                [
                    {
                        classId: 'c',
                        level: 4,
                        choices: { m: [{ id: 'stale' }] },
                    },
                    { classId: 'd', level: 1, choices: { x: [{ id: 'y' }] } },
                ],
                stored
            )
        ).toEqual([
            { classId: 'c', level: 4, choices: { m: [{ id: 'q' }] } },
            { classId: 'd', level: 1 },
        ]);
    });

    it('reads a row stored before backgrounds and picks', () => {
        const row = {
            raceChoices: null,
            feats: null,
            classes: [{ classId: 'c', level: 2, subclassId: null }],
        };

        expect(choicesStateOf(row)).toEqual({
            raceChoices: {},
            feats: [],
            classes: [{ classId: 'c', level: 2 }],
        });
        expect(choicesStateOf(row)).not.toHaveProperty('backgroundId');

        const next = [
            { classId: 'c', level: 3, choices: { m: [{ id: 'q' }] } },
        ];

        expect(keepStoredPicks(next, row.classes)).toEqual([
            { classId: 'c', level: 3 },
        ]);
        expect(keepStoredPicks(next, null)).toEqual([
            { classId: 'c', level: 3 },
        ]);
    });

    it('selectionNeedsFeats: only with picks or feats', () => {
        expect(
            selectionNeedsFeats(
                {
                    raceChoices: {},
                    feats: [],
                    classes: [{ classId: 'c', level: 1 }],
                },
                true
            )
        ).toBe(false);
        expect(
            selectionNeedsFeats(
                {
                    raceChoices: {},
                    feats: [{ id: 'f', source: 'dm' }],
                    classes: [],
                },
                true
            )
        ).toBe(true);
        expect(
            selectionNeedsFeats(
                {
                    raceChoices: {},
                    feats: [{ id: 'f', source: 'dm' }],
                    classes: [],
                },
                false
            )
        ).toBe(false);
        expect(
            selectionNeedsFeats(
                { raceChoices: { v: [{ id: 'f' }] }, feats: [], classes: [] },
                false
            )
        ).toBe(true);
    });
});

describe('subclass picks', () => {
    const entries = [
        { classId: 'c', level: 3 },
        { classId: 'd', level: 3, subclassId: 's1' },
    ];

    it('choicesBodyOf lists subclasses only for entries that have one', () => {
        expect(
            choicesBodyOf({ raceChoices: {}, feats: [], classes: entries })
                .classSubclasses
        ).toEqual({ d: 's1' });
        expect(
            choicesBodyOf({ raceChoices: {}, feats: [], classes: [entries[0]] })
        ).not.toHaveProperty('classSubclasses');
    });
});
