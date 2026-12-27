import { describe, expect, it } from 'vitest';

import { mapScaleRefs, renameScale } from '@/lib/utils/rules/share/rename-scale';

describe('renameScale', () => {
    it('renames the variable and its chance, not a longer id', () => {
        const node = {
            formula: 'scale_fear + scale_fear_2 + scale_fear_chance / 10',
            scaling: { hp: 'scale_fear', ac: 'my_scale_fear' },
            description: 'scale_fear stays in prose',
        };

        expect(renameScale(node, 'fear', 'dread')).toEqual({
            formula: 'scale_dread + scale_fear_2 + scale_dread_chance / 10',
            scaling: { hp: 'scale_dread', ac: 'my_scale_fear' },
            description: 'scale_fear stays in prose',
        });
    });

    it('takes a formula with two scales and a cast value', () => {
        expect(
            mapScaleRefs(
                { formula: 'scale_a + scale_b', count: { cast: 'scale_a' } },
                (id) => `${id}_2`
            )
        ).toEqual({
            formula: 'scale_a_2 + scale_b_2',
            count: { cast: 'scale_a_2' },
        });
    });

    it('renames the scale of a check, a trigger and a threshold effect', () => {
        const node = {
            trigger: { event: 'checkResolved', scale: 'fear' },
            effects: [{ kind: 'check', scale: 'fear' }],
            thresholds: [
                {
                    effects: [
                        { kind: 'changeScale', scale: 'fear', amount: 1 },
                    ],
                },
            ],
        };

        expect(JSON.stringify(renameScale(node, 'fear', 'dread'))).toBe(
            JSON.stringify(node).replaceAll('"fear"', '"dread"')
        );
    });

    it('leaves a lone class column alone', () => {
        const node = { flat: { scale: 'fear' } };

        expect(renameScale(node, 'fear', 'dread')).toEqual(node);
    });

    it('does not chain renames of one pass', () => {
        const map: Record<string, string> = { a: 'b', b: 'c' };

        expect(
            mapScaleRefs(
                {
                    formula: 'scale_a + scale_b',
                    list: [{ kind: 'changeScale', scale: 'a' }],
                },
                (id) => map[id] ?? id
            )
        ).toEqual({
            formula: 'scale_b + scale_c',
            list: [{ kind: 'changeScale', scale: 'b' }],
        });
    });
});
