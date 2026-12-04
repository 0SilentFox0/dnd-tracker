import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

const base = makeParticipant({ id: 'o' });

const owner = {
    ...base,
    spellcasting: {
        ...base.spellcasting,
        spellSlots: {
            '1': { max: 2, current: 0 },
            '3': { max: 2, current: 1 },
            '5': { max: 1, current: 0 },
        },
    },
};

const effect: Effect = {
    kind: 'restoreSpellSlot',
    count: 1,
    level: 'cast',
    maxSlotLevel: 4,
};

const withPact = {
    ...owner,
    spellcasting: {
        ...owner.spellcasting,
        spellSlots: {
            '3': { max: 2, current: 1 },
            pact: { max: 1, current: 0, level: 3 },
        },
    },
};

function restore(
    e: Effect,
    event: Partial<AbilityEvent> = {},
    from: typeof owner = owner
) {
    const ability = resolved({
        trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
        effects: [e],
    });

    return applyEffect({
        participants: [from],
        ability,
        effectIndex: 0,
        ownerId: 'o',
        effect: e,
        targetIds: ['o'],
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 'o',
            targetIds: [],
            ...event,
        } as AbilityEvent,
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    }).participants[0].spellcasting.spellSlots;
}

describe('restoreSpellSlot at the cast level', () => {
    it('restores the pact slot when that was the spent one at a shared level', () => {
        const slots = restore(
            effect,
            { slotLevel: 3, slotKey: 'pact' } as never,
            withPact as never
        );

        expect(slots.pact.current).toBe(1);
        expect(slots['3'].current).toBe(1);
    });

    it('restores the level of the slot that was spent', () => {
        const slots = restore(effect, { slotLevel: 3 } as never);

        expect(slots['3'].current).toBe(2);
        expect(slots['1'].current).toBe(0);
    });

    it('does nothing above maxSlotLevel', () => {
        const slots = restore(effect, { slotLevel: 5 } as never);

        expect(slots['5'].current).toBe(0);
    });

    it('does nothing without a spent slot (grant or cantrip)', () => {
        expect(restore(effect)['3'].current).toBe(1);
    });

    it('restores the lowest slot without level, as before', () => {
        const slots = restore({ kind: 'restoreSpellSlot', count: 1 });

        expect(slots['1'].current).toBe(1);
    });

    it('rejects maxSlotLevel without level', () => {
        const r = AbilitySchema.safeParse({
            id: 'a',
            name: 'x',
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [{ kind: 'restoreSpellSlot', count: 1, maxSlotLevel: 4 }],
        });

        expect(r.success).toBe(false);
    });
});
