import { describe, expect, it } from 'vitest';

import { hasAvailableSlot, slotKeyFor } from '../slot-key';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const caster = (
    slots: Record<string, { max: number; current: number; level?: number }>
): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return { ...p, spellcasting: { ...p.spellcasting, spellSlots: slots } };
};

describe('slotKeyFor', () => {
    it('finds the slot of the level', () => {
        expect(slotKeyFor(caster({ '1': { max: 2, current: 1 } }), 1)).toBe(
            '1'
        );
    });

    it('is undefined for an empty or missing slot', () => {
        expect(
            slotKeyFor(caster({ '1': { max: 2, current: 0 } }), 1)
        ).toBeUndefined();
        expect(slotKeyFor(caster({}), 1)).toBeUndefined();
    });

    it('falls to the pact slot of that level', () => {
        expect(
            slotKeyFor(caster({ pact: { level: 2, max: 1, current: 1 } }), 2)
        ).toBe('pact');
    });
});

describe('hasAvailableSlot', () => {
    it('is true only while a slot has charges left', () => {
        expect(hasAvailableSlot(caster({ '1': { max: 1, current: 1 } }))).toBe(
            true
        );
        expect(hasAvailableSlot(caster({ '1': { max: 1, current: 0 } }))).toBe(
            false
        );
        expect(hasAvailableSlot(caster({}))).toBe(false);
    });
});
