import { describe, expect, it } from 'vitest';

import { RollModifierSchema } from '../../ability-effects';
import { rollCheck } from '../roll-check';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const floor = {
    kind: 'rollModifier',
    roll: 'check',
    mode: 'floor',
    min: 15,
    checkAbility: 'charisma',
};

const speaker = () =>
    grantPassive(makeParticipant({ id: 'p' }), [floor as unknown as StaticEffect]);

const roll = (ability: 'charisma' | 'strength', natural: number) => {
    const p = speaker();

    return rollCheck({
        actor: p,
        subject: { ability },
        participants: [p],
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        presetRoll: natural,
        needed: 18,
    });
};

describe('check floor (glibness)', () => {
    it('schema accepts a check floor with an ability, rejects the ability on other rolls', () => {
        expect(RollModifierSchema.safeParse(floor).success).toBe(true);
        expect(
            RollModifierSchema.safeParse({ ...floor, roll: 'attack' }).success
        ).toBe(false);
        expect(
            RollModifierSchema.safeParse({ ...floor, roll: 'damage', checkAbility: 'charisma' }).success
        ).toBe(false);
    });

    it('a Charisma check of 4 becomes 15', () => {
        expect(roll('charisma', 4).roll).toBe(15);
    });

    it('a higher roll is kept and other abilities are untouched', () => {
        expect(roll('charisma', 18).roll).toBe(18);
        expect(roll('strength', 4).roll).toBe(4);
    });
});
