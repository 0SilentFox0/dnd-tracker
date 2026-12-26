import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEventEnds } from '@/lib/utils/abilities/engine/core/run/event-ends';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { assertAttackAllowed } from '@/lib/utils/battle/attack/assert-allowed';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const calmEffect = makeEffect('calm', {
    effects: [{ type: 'indifferent', value: 1 }],
    source: { participantId: 'cleric', name: 'c' },
    breakOnDamage: true,
});

const withEffects = (p: BattleParticipant, e: ReturnType<typeof makeEffect>[]) => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: e },
});

const cleric = makeParticipant({ id: 'cleric', side: ParticipantSide.ALLY });

const ally = makeParticipant({ id: 'ally', side: ParticipantSide.ALLY });

const brute = withEffects(makeParticipant({ id: 'brute', side: ParticipantSide.ENEMY }), [calmEffect]);

const foe = makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY });

const attack = { type: 'melee' } as unknown as BattleAttack;

describe('indifferent (calm emotions option 2)', () => {
    it('accepts the marker as a condition', () => {
        expect(
            EffectSchema.safeParse({
                kind: 'applyCondition',
                condition: 'indifferent',
                duration: { rounds: 10 },
                breakOnDamage: true,
            }).success
        ).toBe(true);
    });

    it('refuses attacks against the whole side of the source, not other sides', () => {
        const all = [cleric, ally, brute, foe];

        expect(() => assertAttackAllowed(brute, attack, [ally], all)).toThrow(REJECT.indifferentTarget);
        expect(() => assertAttackAllowed(brute, attack, [cleric], all)).toThrow(REJECT.indifferentTarget);
        expect(() => assertAttackAllowed(brute, attack, [foe], all)).not.toThrow();
    });

    it('damage to the bearer ends it', () => {
        expect(applyRawDamage(brute, 3).battleData.activeEffects).toEqual([]);
    });

    it('damage to a visible ally of the bearer ends it', () => {
        const hurt = makeParticipant({ id: 'foe2', side: ParticipantSide.ENEMY });

        const { participants } = applyEventEnds([brute, cleric, hurt], {
            type: 'damageTaken',
            targetId: 'foe2',
            actorId: 'cleric',
            amount: 4,
        } as never);

        expect(participants.find((p) => p.basicInfo.id === 'brute')?.battleData.activeEffects).toEqual([]);
    });

    it('damage to the other side leaves it', () => {
        const { participants } = applyEventEnds([brute, cleric, ally], {
            type: 'damageTaken',
            targetId: 'ally',
            actorId: 'brute',
            amount: 4,
        } as never);

        expect(participants.find((p) => p.basicInfo.id === 'brute')?.battleData.activeEffects).toHaveLength(1);
    });
});
