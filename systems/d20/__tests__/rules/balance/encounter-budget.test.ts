import { describe, expect, it } from 'vitest';

import {
    D20_ENCOUNTER_BUDGETS,
    d20EncounterBudget,
} from '@/systems/d20/rules/balance/encounter-budget';

const party = (n: number, level: number) =>
    Array.from({ length: n }, () => level);

describe('d20 encounter thresholds', () => {
    it('2014: easy, medium, hard, deadly', () => {
        const { difficulties, thresholds } = D20_ENCOUNTER_BUDGETS['2014'];

        expect(difficulties).toEqual(['easy', 'medium', 'hard', 'deadly']);
        expect(thresholds([1])).toEqual([25, 50, 75, 100]);
        expect(thresholds([5])).toEqual([250, 500, 750, 1100]);
        expect(thresholds([11])).toEqual([800, 1600, 2400, 3600]);
        expect(thresholds([20])).toEqual([2800, 5700, 8500, 12700]);
        expect(thresholds(party(4, 3))).toEqual([300, 600, 900, 1600]);
    });

    it('2024: low, moderate, high; the level is clamped to 1-20', () => {
        const { difficulties, thresholds } = D20_ENCOUNTER_BUDGETS['2024'];

        expect(difficulties).toEqual(['low', 'moderate', 'high']);
        expect(thresholds([1])).toEqual([50, 75, 100]);
        expect(thresholds([10])).toEqual([1600, 2300, 3100]);
        expect(thresholds([20])).toEqual([6400, 13200, 22000]);
        expect(thresholds([0, 25])).toEqual([6450, 13275, 22100]);
    });

    it('the edition of the encounters section picks the budget', () => {
        const encounters = { balance: 'xp', autoXp: false } as const;

        expect(
            d20EncounterBudget({ encounters: { ...encounters, edition: '2024' } })
        ).toBe(D20_ENCOUNTER_BUDGETS['2024']);
    });
});

describe('d20 multiplier for several monsters', () => {
    const { multiplier } = D20_ENCOUNTER_BUDGETS['2014'];

    it('2014, a party of 3-5', () => {
        expect(
            [1, 2, 3, 6, 7, 10, 11, 14, 15, 30].map((m) => multiplier(m, 4))
        ).toEqual([1, 1.5, 2, 2, 2.5, 2.5, 3, 3, 4, 4]);
    });

    it('2014: a party under 3 is a step up, 6 and more a step down', () => {
        expect([1, 2, 15].map((m) => multiplier(m, 2))).toEqual([1.5, 2, 5]);
        expect([1, 2, 15].map((m) => multiplier(m, 6))).toEqual([0.5, 1, 3]);
    });

    it('2024 has none', () => {
        expect(D20_ENCOUNTER_BUDGETS['2024'].multiplier(15, 2)).toBe(1);
    });
});
