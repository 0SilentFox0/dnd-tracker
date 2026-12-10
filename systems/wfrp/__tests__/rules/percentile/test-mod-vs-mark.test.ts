import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { markKey } from '@/lib/utils/abilities/engine/effects/marks';
import { wfrpTestBonus } from '@/systems/wfrp/rules/percentile/test-bonus';
import type { BattleParticipant } from '@/types/battle';

const hunter = () => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                resolved({
                    id: 'a',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'wfrpTestMod',
                            test: '*',
                            sl: 1,
                            vsMark: 'quarry',
                        },
                    ],
                } as never),
            ],
        },
    };
};

const foe = (id: string, sourceId?: string): BattleParticipant => {
    const p = makeParticipant({ id });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: sourceId
                ? [
                      {
                          id: 'm',
                          name: 'quarry',
                          type: 'debuff' as const,
                          duration: 5,
                          appliedAt: { round: 1, timestamp: new Date() },
                          effects: [],
                          abilityKey: markKey('quarry'),
                          source: { participantId: sourceId, name: sourceId },
                      },
                  ]
                : [],
        },
    };
};

const ref = (opponentId?: string) => ({
    skill: 'melee',
    characteristic: 'ws' as const,
    opponentId,
});

describe('wfrpTestMod vsMark', () => {
    it('gives the SL only against an opponent marked by the owner', () => {
        const ps = [hunter(), foe('quarry', 'h'), foe('other')];

        expect(wfrpTestBonus(ps, 'h', ref('quarry')).sl).toBe(1);
        expect(wfrpTestBonus(ps, 'h', ref('other')).sl).toBe(0);
    });

    it('gives nothing without an opponent or when the mark belongs to someone else', () => {
        const ps = [hunter(), foe('quarry', 'someone')];

        expect(wfrpTestBonus(ps, 'h', ref()).sl).toBe(0);
        expect(wfrpTestBonus(ps, 'h', ref('quarry')).sl).toBe(0);
    });
});
