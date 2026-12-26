import { describe, expect, it } from 'vitest';

import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { durationRounds, roundsValue } from '@/lib/utils/abilities/engine/core/formula/duration';
import { DurationSchema } from '@/lib/utils/abilities/schema';
import { durationSeg } from '@/lib/utils/abilities/segments';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const wfrp = () => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, wp: 42 },
            }),
        },
    };
};

const d20 = () => {
    const p = makeParticipant({ id: 'd' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            wisdom: 16,
            modifiers: { ...p.abilities.modifiers, wisdom: 3 },
        },
    };
};

describe('duration schema', () => {
    it('accepts numbers and formulas', () => {
        expect(DurationSchema.safeParse({ rounds: 10 }).success).toBe(true);
        expect(
            DurationSchema.safeParse({ rounds: { formula: 'wpb' } }).success
        ).toBe(true);
    });

    it('rejects zero and an empty formula', () => {
        expect(DurationSchema.safeParse({ rounds: 0 }).success).toBe(false);
        expect(
            DurationSchema.safeParse({ rounds: { formula: '' } }).success
        ).toBe(false);
    });
});

describe('roundsValue', () => {
    it('returns numbers as they are', () => {
        expect(roundsValue(7, undefined)).toBe(7);
    });

    it('reads wfrp characteristic bonuses', () => {
        expect(roundsValue({ formula: 'wpb' }, wfrp())).toBe(4);
        expect(roundsValue({ formula: 'wpb*10' }, wfrp())).toBe(40);
    });

    it('reads d20 modifiers', () => {
        expect(roundsValue({ formula: 'wis_mod' }, d20())).toBe(3);
    });

    it('clamps into 1..MAX_DURATION_ROUNDS', () => {
        expect(roundsValue({ formula: '0' }, wfrp())).toBe(1);
        expect(roundsValue({ formula: '99999999' }, wfrp())).toBe(
            MAX_DURATION_ROUNDS
        );
    });

    it('rolls dice through rng and averages without one', () => {
        expect(roundsValue({ formula: '1d4' }, wfrp(), () => 0.99)).toBe(4);
        expect(roundsValue({ formula: '1d4' }, wfrp())).toBe(2);
    });

    it('falls back to 1 without an owner or on a broken formula', () => {
        expect(roundsValue({ formula: 'wpb' }, undefined)).toBe(1);
        expect(roundsValue({ formula: 'wis_mod' }, wfrp())).toBeGreaterThanOrEqual(1);
        expect(roundsValue({ formula: 'x +' }, wfrp())).toBe(1);
    });

    it('durationRounds delegates to rounds', () => {
        expect(durationRounds({ rounds: { formula: 'wpb' } }, wfrp())).toBe(4);
    });
});

describe('duration summary', () => {
    it('renders a formula segment', () => {
        expect(durationSeg({ formula: 'wpb' })).toEqual({
            key: 'summary.durationFormula',
            params: { formula: 'wpb' },
        });
    });
});
