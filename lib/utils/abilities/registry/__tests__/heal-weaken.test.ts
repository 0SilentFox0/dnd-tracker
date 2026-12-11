import { describe, expect, it } from 'vitest';

import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const hurt = () => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 't', name: 't' },
        combatStats: { ...base.combatStats, currentHp: 1, maxHp: 100 },
    };
};

const healed = (amount: Extract<Effect, { kind: 'heal' }>['amount']) => {
    const effect = { kind: 'heal', amount, target: 'self' } as Effect;

    const r = applyEffect({
        participants: [hurt()],
        ability: resolved({
            name: 'Drain',
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 't',
        effect,
        targetIds: ['t'],
        weaken: 30,
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 't',
            targetIds: ['t'],
            damage: 20,
        },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    });

    return r.participants[0].combatStats.currentHp - 1;
};

describe('suppression cut on instant heals', () => {
    it('cuts a plain heal', () => {
        expect(healed(20)).toBe(14);
    });

    it('does not cut a heal that mirrors already-cut event damage', () => {
        expect(healed({ percentOf: 'eventDamage', value: 100 })).toBe(20);
    });
});
