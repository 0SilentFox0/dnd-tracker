import { describe, expect, it } from 'vitest';

import type { Effect } from '@/lib/utils/abilities/schema';
import {
    weakenedAmount,
    weakenedDamageCut,
    weakenEffect,
    weakenValue,
} from '@/lib/utils/battle/spell/numbers/weaken';

const armor = (flat: number, rounds = 3): Effect => ({
    kind: 'modifyStat',
    stat: 'armor',
    flat,
    duration: { rounds },
});

describe('weakenValue', () => {
    it('cuts the magnitude, rounds, keeps the sign and never drops below 1', () => {
        expect(weakenValue(3, 30)).toBe(2);
        expect(weakenValue(3, 10)).toBe(3);
        expect(weakenValue(-3, 30)).toBe(-2);
        expect(weakenValue(1, 30)).toBe(1);
        expect(weakenValue(0, 30)).toBe(0);
    });
});

describe('weakenedDamageCut', () => {
    it('truncates so a small sum is not over-cut', () => {
        expect(weakenedDamageCut(3, 10)).toBe(0);
        expect(weakenedDamageCut(7, 10)).toBe(0);
        expect(weakenedDamageCut(18, 10)).toBe(1);
        expect(weakenedDamageCut(18, 20)).toBe(3);
        expect(weakenedDamageCut(18, 30)).toBe(5);
    });
});

describe('weakenedAmount', () => {
    it('truncates the cut and keeps at least 1 of a heal that exists', () => {
        expect(weakenedAmount(24, 30)).toBe(17);
        expect(weakenedAmount(7, 10)).toBe(7);
        expect(weakenedAmount(1, 30)).toBe(1);
        expect(weakenedAmount(9, 30)).toBe(7);
        expect(weakenedAmount(0, 30)).toBe(0);
    });
});

describe('weakenEffect', () => {
    it('cuts stat strength and duration: +3 armor for 3 rounds at 30 % is +2 for 2', () => {
        expect(weakenEffect(armor(3), 30)).toMatchObject({
            flat: 2,
            duration: { rounds: 2 },
        });
    });

    it('keeps at least 1 round and cuts a debuff by magnitude', () => {
        expect(weakenEffect(armor(-3, 1), 30)).toMatchObject({
            flat: -2,
            duration: { rounds: 1 },
        });
    });

    it('cuts a damage bonus percent and leaves formulas and dice alone', () => {
        expect(
            weakenEffect(
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    percent: 15,
                    duration: { rounds: 3 },
                },
                20
            )
        ).toMatchObject({ percent: 12, duration: { rounds: 2 } });

        const formula = {
            kind: 'modifyStat',
            stat: 'speed',
            flat: { formula: 'x' },
            duration: { rounds: 3 },
        } as Effect;

        expect(weakenEffect(formula, 30)).toMatchObject({
            flat: { formula: 'x' },
            duration: { rounds: 2 },
        });
    });

    it('effects without a number only lose duration', () => {
        expect(
            weakenEffect(
                { kind: 'flag', flag: 'disadvantage', duration: { rounds: 3 } },
                30
            )
        ).toMatchObject({ duration: { rounds: 2 } });

        expect(
            weakenEffect(
                {
                    kind: 'applyCondition',
                    condition: 'stunned',
                    duration: { rounds: 3 },
                },
                30
            )
        ).toMatchObject({ condition: 'stunned', duration: { rounds: 2 } });
    });

    it('leaves healing, ticks and direct damage to their own appliers', () => {
        const untouched: Effect[] = [
            { kind: 'heal', amount: 10 },
            { kind: 'tempHp', amount: 10 },
            {
                kind: 'dot',
                damagePerRound: 5,
                damageType: 'poison',
                duration: { rounds: 3 },
            },
            { kind: 'hot', healPerRound: 5, duration: { rounds: 3 } },
            { kind: 'dealDamage', amount: 10, damageType: 'fire' },
        ];

        for (const e of untouched) expect(weakenEffect(e, 30)).toBe(e);
    });

    it('does nothing without a suppression', () => {
        const e = armor(3);

        expect(weakenEffect(e, 0)).toBe(e);
    });
});
