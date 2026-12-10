import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { ConditionSchema } from '@/lib/utils/abilities/schema/conditions';

const harpy = makeParticipant({ id: 'harpy', side: ParticipantSide.ENEMY });

const victim = makeParticipant({ id: 'victim' });

const hitBy = (actorId: string) => ({
    type: 'damageTaken' as const,
    actorId,
    targetId: 'victim',
    amount: 5,
});

const ctx = (actorId: string) => ({
    owner: victim,
    event: hitBy(actorId),
    participants: [harpy, victim],
    grantSourceId: 'harpy',
});

describe('actorIsGrantSource', () => {
    it('parses, also under not', () => {
        expect(ConditionSchema.safeParse({ type: 'actorIsGrantSource' }).success).toBe(true);
        expect(
            ConditionSchema.safeParse({
                type: 'not',
                condition: { type: 'actorIsGrantSource' },
            }).success
        ).toBe(true);
    });

    it('holds when the damage came from whoever granted the ability', () => {
        expect(evaluateCondition({ type: 'actorIsGrantSource' }, ctx('harpy'))).toBe(true);
        expect(evaluateCondition({ type: 'actorIsGrantSource' }, ctx('other'))).toBe(false);
    });

    it('is false without a grant source', () => {
        expect(
            evaluateCondition(
                { type: 'actorIsGrantSource' },
                { ...ctx('harpy'), grantSourceId: undefined }
            )
        ).toBe(false);
    });
});
