import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';

describe('applyRollUses', () => {
    it('records each use', () => {
        const a = makeParticipant({ id: 'a' });

        const [r] = applyRollUses(
            [a],
            [
                { ownerId: 'a', abilityKey: 'k' },
                { ownerId: 'a', abilityKey: 'k' },
            ],
            2
        );

        expect(r.battleData.abilityUsage?.k).toMatchObject({
            turn: 2,
            battle: 2,
            lastRound: 2,
        });
    });

    it('charges the pool', () => {
        const a = makeParticipant({ id: 'a' });

        const [r] = applyRollUses(
            [a],
            [{ ownerId: 'a', abilityKey: 'k', pool: { key: 'pp', cost: 3 } }],
            1
        );

        expect(r.battleData.abilityUsage?.pp.battle).toBe(3);
    });

    it('returns the same array when empty', () => {
        const ps = [makeParticipant({ id: 'a' })];

        expect(applyRollUses(ps, [], 1)).toBe(ps);

        expect(applyRollUses(ps, undefined, 1)).toBe(ps);
    });
});
