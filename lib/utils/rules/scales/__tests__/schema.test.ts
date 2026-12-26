import { describe, expect, it } from 'vitest';

import { MAX_SCALES, salvageScales, type Scale, ScaleSchema } from '../schema';

import { ModifyStatSchema } from '@/lib/utils/abilities/schema/effects/modifier';
import { parseRules, parseStrictRules } from '@/lib/utils/rules/schema';

const scale = (patch: Partial<Scale> = {}): Scale => ({
    id: 'fatigue',
    name: 'Fatigue',
    enabled: true,
    color: '#d3b060',
    appliesTo: 'all',
    min: 0,
    max: 6,
    start: 0,
    visibleTo: 'allies',
    keep: 'always',
    recovery: [{ on: 'longRest', to: -1 }],
    fear: false,
    thresholds: [
        {
            id: 'tired',
            name: 'Tired',
            when: 'atLeast',
            value: 3,
            effects: [{ kind: 'modifyStat', stat: 'attackBonus', flat: -2 }],
        },
    ],
    ...patch,
});

const threshold = (effect: object) =>
    scale({
        thresholds: [
            {
                id: 't',
                name: 'T',
                when: 'atLeast',
                value: 1,
                effects: [effect as never],
            },
        ],
    });

const ok = (s: Scale) => ScaleSchema.safeParse(s).success;

const strict = (list: Scale[]) => () =>
    parseStrictRules({ system: { key: 'd20' }, scales: { list } });

describe('scale schema', () => {
    it('takes a scale with a threshold', () => {
        expect(ok(scale())).toBe(true);
    });

    it('rejects a hyphen in the id and an empty range', () => {
        expect(ok(scale({ id: 'my-scale' }))).toBe(false);
        expect(ok(scale({ min: 3, max: 3 }))).toBe(false);
    });

    it('rejects a threshold on a baked stat and on its own scale', () => {
        expect(
            ok(threshold({ kind: 'modifyStat', stat: 'maxHp', flat: 1 }))
        ).toBe(false);
        expect(
            ok(
                threshold({
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'fatigue',
                    flat: 1,
                })
            )
        ).toBe(false);
        expect(
            ok(
                threshold({
                    kind: 'flag',
                    flag: 'scaleFloor',
                    scale: 'fatigue',
                    value: 1,
                })
            )
        ).toBe(false);
        expect(
            ok(
                threshold({
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'other',
                    flat: 1,
                })
            )
        ).toBe(true);
    });

    it('needs the scale of a scale stat', () => {
        expect(
            ModifyStatSchema.safeParse({
                kind: 'modifyStat',
                stat: 'scale',
                flat: 1,
            }).success
        ).toBe(false);
    });

    it('limits own scales to 8', () => {
        const list = Array.from({ length: MAX_SCALES + 1 }, (_, i) =>
            scale({ id: `s${i}` })
        );

        expect(strict(list.slice(0, MAX_SCALES))).not.toThrow();
        expect(strict(list)).toThrow();
    });

    it('salvages the good entries of a stored list', () => {
        const stored = [
            scale({ id: 'a' }),
            { id: 'broken' },
            scale({ id: 'b' }),
        ];

        expect(salvageScales(stored)?.map((s) => s.id)).toEqual(['a', 'b']);
        expect(
            parseRules({
                system: { key: 'd20' },
                scales: { list: stored },
            }).scales.list.map((s) => s.id)
        ).toEqual(['a', 'b']);
    });

    it('gives rules without scales an empty section', () => {
        expect(parseRules({ system: { key: 'd20' } }).scales).toEqual({
            list: [],
        });
    });
});
