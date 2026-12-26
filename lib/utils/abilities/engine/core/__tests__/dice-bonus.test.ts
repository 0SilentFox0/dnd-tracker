import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
import { numericStrength } from '@/lib/utils/abilities/engine/core/formula/strength-core';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { StaticEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';

const bless = {
    kind: 'modifyStat',
    stat: 'attackBonus',
    roll: '1d4',
} as StaticEffect;

const a = makeParticipant({ id: 'a' });

describe('collectModifiers rolled bonuses', () => {
    it('collects a roll without a flat part', () => {
        const m = collectModifiers([a], 'a', { stat: 'attackBonus' }, [bless]);

        expect(m.flat).toBe(0);
        expect(m.rolls).toMatchObject([{ dice: '1d4', times: 1 }]);
    });

    it('entries without a roll leave rolls empty and sums unchanged', () => {
        const m = collectModifiers([a], 'a', { stat: 'attackBonus' }, [
            { kind: 'modifyStat', stat: 'attackBonus', flat: 2 },
        ] as StaticEffect[]);

        expect(m).toMatchObject({ flat: 2, rolls: [] });
    });

    it('perMark multiplies the number of rolls', () => {
        const target = {
            ...makeParticipant({ id: 't' }),
        };

        const marked = {
            ...target,
            battleData: {
                ...target.battleData,
                activeEffects: [
                    makeEffect('m1', {
                        abilityKey: 'mark:hex',
                        source: { participantId: 'a', name: 'a' },
                    }),
                    makeEffect('m2', {
                        abilityKey: 'mark:hex',
                        source: { participantId: 'a', name: 'a' },
                    }),
                ],
            },
        };

        const m = collectModifiers(
            [a, marked],
            'a',
            { damage: { kind: 'melee', targetId: 't' } },
            [
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    roll: '1d6',
                    perMark: 'hex',
                },
            ] as StaticEffect[]
        );

        expect(m.rolls).toMatchObject([{ dice: '1d6', times: 2 }]);
    });
});

describe('rollDiceBonuses', () => {
    const entry = { dice: '1d4', times: 1, label: 'Bless' };

    it('rolls through rng and reports each die', () => {
        const r = rollDiceBonuses([entry, { ...entry, times: 2 }], seq(0.99, 0));

        expect(r.rolls.map((x) => x.value)).toEqual([4, 1, 4]);
        expect(r.total).toBe(9);
    });

    it('a negative bonus subtracts', () => {
        const r = rollDiceBonuses([{ ...entry, dice: '-1d4' }], seq(0.99));

        expect(r.total).toBe(-4);
    });

    it('without rng uses the floored average and reports no dice', () => {
        expect(rollDiceBonuses([entry])).toEqual({ total: 2, rolls: [] });
    });

    it('formats the log line', () => {
        const line = diceBonusLine('Hero', rollDiceBonuses([entry], seq(0.5)).rolls);

        expect(JSON.stringify(line)).toContain('+3 (1d4)');
    });
});

describe('schema and strength', () => {
    it('roll is allowed only on attackBonus and savingThrow', () => {
        const parse = (e: unknown) => StaticEffectSchema.safeParse(e).success;

        expect(parse({ kind: 'modifyStat', stat: 'attackBonus', roll: '-1d4' })).toBe(true);
        expect(parse({ kind: 'modifyStat', stat: 'armor', roll: '1d4' })).toBe(false);
        expect(parse({ kind: 'modifyStat', stat: 'attackBonus', roll: '1d4+1' })).toBe(false);
        expect(
            parse({ kind: 'damageBonus', filter: { kind: 'all' }, roll: '1d8' })
        ).toBe(true);
    });

    it('counts the roll average for balance', () => {
        expect(numericStrength(bless)).toBe(2.5);
    });
});
