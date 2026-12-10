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
    kind: 'dot' as const,
    damagePerRound: '3d6',
    damageType: 'necrotic',
    duration: { rounds: 10 },
    endCheck: { skill: 'medicine' as const, dc: 17 },
};

describe('dot.endCheck', () => {
    it('parses and rejects an unknown skill', () => {
        expect(EffectSchema.safeParse(EFFECT).success).toBe(true);
        expect(
            EffectSchema.safeParse({
                ...EFFECT,
                endCheck: { skill: 'flying', dc: 17 },
            }).success
        ).toBe(false);
    });

    it('is carried onto the wound effect', () => {
        const owner = makeParticipant({ id: 'devil', side: ParticipantSide.ENEMY });

        const result = applyEffect({
            participants: [owner, makeParticipant({ id: 'victim' })],
            ability: resolved({ trigger: { event: 'action' }, effects: [EFFECT] }),
            effectIndex: 0,
            ownerId: 'devil',
            effect: EFFECT,
            targetIds: ['victim'],
            event: { type: 'action', actorId: 'devil', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });

        const wound = result.participants[1].battleData.activeEffects.find(
            (e) => e.dotDamage
        );

        expect(wound?.dotDamage?.endCheck).toEqual({ skill: 'medicine', dc: 17 });
    });
});
