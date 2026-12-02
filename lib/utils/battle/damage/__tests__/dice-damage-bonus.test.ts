import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { calculateDamageWithModifiersImpl } from '@/lib/utils/battle/damage/impl';

const weaken = (ability?: string) =>
    ({
        kind: 'damageBonus',
        filter: { kind: 'all', ...(ability && { ability }) },
        roll: '-1d8',
    }) as StaticEffect;

const attacker = createMockParticipant();

const damage = (extra: StaticEffect[], statKey: 'strength' | 'dexterity', rng?: () => number) =>
    calculateDamageWithModifiersImpl(attacker, 10, 0, AttackType.MELEE, {
        allParticipants: [attacker],
        actionModifiers: extra,
        statKey,
        rng,
    });

describe('rolled damage bonus', () => {
    it('reduces damage of strength attacks only (Ray of Enfeeblement)', () => {
        const str = damage([weaken('strength')], 'strength', seq(0.99));

        const dex = damage([weaken('strength')], 'dexterity', seq(0.99));

        expect(str.totalDamage).toBe(2);
        expect(dex.totalDamage).toBe(10);
    });

    it('adds a breakdown row and a step with the dice', () => {
        const r = damage([weaken()], 'strength', seq(0.5));

        expect(r.breakdown.some((row) => row.value === '-5 (-1d8)')).toBe(true);
        expect(r.steps.at(-1)).toMatchObject({ kind: 'flat', value: -5 });
    });

    it('uses the average without rng and never throws', () => {
        const bonus = {
            kind: 'damageBonus',
            filter: { kind: 'all' },
            roll: '1d8',
        } as StaticEffect;

        expect(damage([bonus], 'strength').totalDamage).toBe(14);
    });

    it('records without roll keep the same sums', () => {
        const flat = {
            kind: 'damageBonus',
            filter: { kind: 'all' },
            flat: 3,
        } as StaticEffect;

        expect(damage([flat], 'strength').totalDamage).toBe(13);
    });
});
