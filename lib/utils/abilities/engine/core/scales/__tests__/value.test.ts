import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    formulaContext,
    resolveFlat,
} from '@/lib/utils/abilities/engine/core/formula/flat';
import * as reading from '@/lib/utils/abilities/engine/core/scales/reading';
import {
    scaleChance,
    scaleValue,
} from '@/lib/utils/abilities/engine/core/scales/value';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type { Condition, FlagEffect } from '@/lib/utils/abilities/schema';
import type { BattleParticipant } from '@/types/battle';

const passive = (effects: FlagEffect[], condition?: Condition, id = 'a') =>
    resolved({ id, trigger: { event: 'passive' }, effects, condition });

function scaled(
    value: number,
    flags: FlagEffect[] = [],
    bounds: [number, number] = [-3, 3],
    id = 'p'
): BattleParticipant {
    const p = makeParticipant({
        id,
        abilities: flags.length ? [passive(flags)] : [],
    });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            scales: {
                courage: { value, min: bounds[0], max: bounds[1] },
            },
        },
    };
}

const timed = (p: BattleParticipant, flat: number): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            makeEffect('m', {
                abilityEffects: [
                    {
                        kind: 'modifyStat',
                        stat: 'scale',
                        scale: 'courage',
                        flat,
                    },
                ],
            }),
        ],
    },
});

const value = (p: BattleParticipant, all?: BattleParticipant[]) =>
    scaleValue(p, 'courage', all).value;

const atLeast = (n: number, who: 'self' = 'self'): Condition => ({
    type: 'scaleAtLeast',
    who,
    scale: 'courage',
    value: n,
});

const noNegative: FlagEffect = {
    kind: 'flag',
    flag: 'scaleFloor',
    scale: 'courage',
    value: 0,
};

const floor = (n: number): FlagEffect => ({ ...noNegative, value: n });

const ignore: FlagEffect = {
    kind: 'flag',
    flag: 'scaleIgnore',
    scale: 'courage',
};

describe('scaleValue', () => {
    it('adds timed changes within the bounds', () => {
        expect(value(timed(scaled(2), 1))).toBe(3);
        expect(value(timed(scaled(3), 1))).toBe(3);
        expect(value(timed(scaled(-1), 1))).toBe(0);
        expect(value(timed(scaled(3, [], [0, 0]), 1))).toBe(0);
        expect(value(timed(scaled(-3, [], [-2, 2]), -1))).toBe(-2);
    });

    it('applies floors after the sum and above the bounds', () => {
        expect(value(timed(scaled(-2, [noNegative]), 1))).toBe(0);
        expect(value(scaled(2, [noNegative]))).toBe(2);
        expect(value(scaled(-2, [floor(1)]))).toBe(1);
        expect(value(scaled(3, [floor(1)]))).toBe(3);
        expect(value(scaled(-2, [floor(1), noNegative]))).toBe(1);
        expect(value(scaled(0, [floor(5)]))).toBe(5);
    });

    it('is zero when ignored, also over a floor', () => {
        expect(scaleValue(scaled(3, [ignore]), 'courage')).toEqual({
            value: 0,
            ignored: true,
        });
        expect(value(scaled(-2, [floor(1), ignore]))).toBe(0);
    });

    it("counts an ally's aura flag, but not in the own reading", () => {
        const ally = makeParticipant({
            id: 'ally',
            side: ParticipantSide.ALLY,
            abilities: [passive([{ ...ignore, target: 'allAllies' }])],
        });

        const p = scaled(-3);

        expect(scaleValue(p, 'courage', [p, ally]).ignored).toBe(true);
        expect(scaleValue(p, 'courage', [p, ally], { own: true }).value).toBe(
            -3
        );
    });

    it('sums the chances of the named scale only', () => {
        const p = scaled(1, [
            { kind: 'flag', flag: 'scaleChance', scale: 'courage', percent: 20 },
            { kind: 'flag', flag: 'scaleChance', scale: 'other', percent: 50 },
        ]);

        expect(scaleChance(p, 'courage')).toBe(20);
        expect(formulaContext(p, [p], 'scale_courage_chance / 10')).toMatchObject(
            { scale_courage_chance: 20 }
        );
    });

    it('ends when flags are conditioned on each other', () => {
        const p = scaled(1);

        const cross = (scale: string, on: string) =>
            passive(
                [{ kind: 'flag', flag: 'scaleFloor', scale, value: 2 }],
                { type: 'scaleAtLeast', who: 'self', scale: on, value: 1 },
                `a-${scale}-${on}`
            );

        const q: BattleParticipant = {
            ...p,
            battleData: {
                ...p.battleData,
                scales: {
                    courage: { value: 1, min: -3, max: 3 },
                    calm: { value: 1, min: -3, max: 3 },
                },
                resolvedAbilities: [
                    cross('courage', 'calm'),
                    cross('calm', 'courage'),
                    cross('courage', 'courage'),
                ],
            },
        };

        expect(value(q)).toBe(2);
    });
});

describe('scale conditions', () => {
    const holds = (c: Condition, p: BattleParticipant) =>
        evaluateCondition(c, { owner: p, event: null, participants: [p] });

    it('reads 0 without the scale, so `not atLeast 0` stays false', () => {
        const none = makeParticipant({ id: 'n' });

        expect(holds(atLeast(0), none)).toBe(true);
        expect(holds({ type: 'not', condition: atLeast(0) }, none)).toBe(false);
        expect(holds(atLeast(1), none)).toBe(false);
    });

    it('sees the flags in a condition', () => {
        expect(holds(atLeast(0), scaled(-2, [noNegative]))).toBe(true);
    });

    it('freeTurn: false for who loses the turn or plays it on their own', () => {
        const free: Condition = { type: 'freeTurn' };

        const p = scaled(0);

        expect(holds(free, p)).toBe(true);

        for (const action of ['halt', 'attackRandom'] as const)
            expect(
                holds(free, {
                    ...p,
                    battleData: { ...p.battleData, forcedAction: { action } },
                })
            ).toBe(false);
    });

    it('freeTurn unspent: false once an action is gone before the turn', () => {
        const p = scaled(0);

        const stunned = {
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: true },
        };

        expect(holds({ type: 'freeTurn', unspent: true }, p)).toBe(true);
        expect(holds({ type: 'freeTurn', unspent: true }, stunned)).toBe(false);
        expect(holds({ type: 'freeTurn' }, stunned)).toBe(true);
    });
});

describe('scale formulas and thresholds', () => {
    it('reads only the scales a formula names', () => {
        const spy = vi.spyOn(reading, 'scaleValue');

        resolveFlat({ formula: '1 + hero_level' }, scaled(2));

        expect(spy).not.toHaveBeenCalled();
        resolveFlat({ formula: 'scale_courage' }, scaled(2));
        expect(spy).toHaveBeenCalledOnce();
        spy.mockRestore();
    });

    it("sees an ally's flag in a condition and in a formula", () => {
        const ally = makeParticipant({
            id: 'ally',
            abilities: [passive([{ ...floor(1), target: 'allAllies' }])],
        });

        const p = scaled(-2);

        const all = [p, ally];

        expect(
            evaluateCondition(atLeast(1), {
                owner: p,
                event: null,
                participants: all,
            })
        ).toBe(true);
        expect(resolveFlat({ formula: 'scale_courage' }, p, all)).toBe(1);
    });

    it('reads an unknown scale as 0', () => {
        expect(resolveFlat({ formula: '2 + scale_nothing' }, scaled(2))).toBe(2);
    });

    it('a threshold bonus to speed comes and goes with the scale', () => {
        const threshold = resolved(
            {
                trigger: { event: 'passive' },
                condition: atLeast(2),
                effects: [{ kind: 'modifyStat', stat: 'speed', flat: -10 }],
            },
            { type: 'scale', id: 'courage' }
        );

        const at = (n: number) => {
            const p = scaled(n);

            const q = {
                ...p,
                battleData: {
                    ...p.battleData,
                    resolvedAbilities: [threshold],
                },
            };

            return collectModifiers([q], 'p', { stat: 'speed' }).flat;
        };

        expect(at(2)).toBe(-10);
        expect(at(1)).toBe(0);
    });

    it('a threshold of one scale changes another', () => {
        const threshold = resolved(
            {
                trigger: { event: 'passive' },
                condition: {
                    type: 'scaleAtLeast',
                    who: 'self',
                    scale: 'fatigue',
                    value: 1,
                },
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'scale',
                        scale: 'courage',
                        flat: -1,
                    },
                ],
            },
            { type: 'scale', id: 'fatigue' }
        );

        const p = scaled(2);

        const q: BattleParticipant = {
            ...p,
            battleData: {
                ...p.battleData,
                scales: {
                    ...p.battleData.scales,
                    fatigue: { value: 1, min: 0, max: 6 },
                },
                resolvedAbilities: [threshold],
            },
        };

        expect(value(q)).toBe(1);
    });
});
