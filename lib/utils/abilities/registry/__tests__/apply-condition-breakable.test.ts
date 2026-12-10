import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const EFFECT = {
    kind: 'applyCondition' as const,
    condition: 'restrained',
    duration: { rounds: 99 },
    breakable: { ac: 20, hp: 90, immune: ['poison', 'psychic'] },
    endsOn: ['sourceDown' as const],
};

describe('applyCondition.breakable', () => {
    it('parses with sourceDown and bounds the numbers', () => {
        expect(EffectSchema.safeParse(EFFECT).success).toBe(true);
        expect(
            EffectSchema.safeParse({
                ...EFFECT,
                breakable: { ac: 10, hp: 0 },
            }).success
        ).toBe(false);
    });

    it('allows two ends-on triggers', () => {
        expect(
            EffectSchema.safeParse({
                ...EFFECT,
                endsOn: ['sourceDown', 'allyHelp'],
            }).success
        ).toBe(true);
    });

    it('puts the destructible restraint on the target', () => {
        const owner = makeParticipant({ id: 'erinyes', side: ParticipantSide.ENEMY });

        const target = makeParticipant({ id: 'victim' });

        const result = applyEffect({
            participants: [owner, target],
            ability: resolved({ trigger: { event: 'action' }, effects: [EFFECT] }),
            effectIndex: 0,
            ownerId: 'erinyes',
            effect: EFFECT,
            targetIds: ['victim'],
            event: { type: 'action', actorId: 'erinyes', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });

        const held = result.participants[1].battleData.activeEffects.find((e) =>
            e.effects.some((m) => m.type === 'restrained')
        );

        expect(held?.breakable).toEqual(EFFECT.breakable);
        expect(held?.endsOn).toEqual(['sourceDown']);
    });
});
