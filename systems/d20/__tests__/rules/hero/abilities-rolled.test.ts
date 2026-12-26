import { describe, expect, it } from 'vitest';

import { createRng } from '@/lib/utils/characters/generate';
import {
    rollAbilityArray,
    rolledScores,
    validateAbilityScores,
} from '@/systems/d20/rules/hero/ability-methods';

const all = (n: number) => ({
    strength: n,
    dexterity: n,
    constitution: n,
    intelligence: n,
    wisdom: n,
    charisma: n,
});

const seq = (values: number[]) => {
    let i = 0;

    return () => values[i++ % values.length];
};

describe('rollAbilityArray', () => {
    it('maps rng to dice and drops the lowest die', () => {
        const rolls = rollAbilityArray(seq([0, 0.2, 0.5, 0.99]));

        expect(rolls[0].dice).toEqual([1, 2, 4, 6]);
        expect(rolls[0].total).toBe(12);
    });

    it('returns six totals within 3..18', () => {
        const rolls = rollAbilityArray(createRng(7));

        expect(rolls).toHaveLength(6);

        for (const r of rolls) {
            expect(r.total).toBeGreaterThanOrEqual(3);
            expect(r.total).toBeLessThanOrEqual(18);
            expect(r.total).toBe(
                r.dice.reduce((a, b) => a + b, 0) - Math.min(...r.dice)
            );
        }
    });
});

describe('validateAbilityScores rolled', () => {
    it('accepts 3 and 18', () => {
        expect(validateAbilityScores(all(3), 'rolled')).toBe(true);
        expect(validateAbilityScores(all(18), 'rolled')).toBe(true);
    });

    it.each([2, 19, 10.5, NaN])('rejects %s', (v) => {
        expect(validateAbilityScores({ ...all(10), wisdom: v }, 'rolled')).toBe(
            false
        );
    });
});

describe('rolledScores', () => {
    it('assigns totals descending, primary abilities first', () => {
        const rolls = [10, 15, 8, 12, 17, 9].map((total) => ({
            dice: [1, 1, 1, 1] as [number, number, number, number],
            total,
        }));

        expect(rolledScores(rolls, ['charisma'])).toEqual({
            charisma: 17,
            constitution: 15,
            dexterity: 12,
            wisdom: 10,
            intelligence: 9,
            strength: 8,
        });
    });
});
