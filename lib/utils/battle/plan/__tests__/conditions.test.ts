import { describe, expect, it } from 'vitest';

import { conditionsHold } from '../conditions';
import type { PlanFrame } from '../events';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleParticipant } from '@/types/battle';

function mk(
    id: string,
    side: ParticipantSide,
    hp: number,
    status = CombatStatus.ACTIVE as string
): BattleParticipant {
    const p = createMockParticipant();

    p.basicInfo.id = id;
    p.basicInfo.side = side;
    p.combatStats = {
        ...p.combatStats,
        maxHp: 100,
        currentHp: hp,
        status,
    } as BattleParticipant['combatStats'];

    return p;
}

const frame = (participants: BattleParticipant[], round = 3): PlanFrame => ({
    participants,
    round,
    turnIndex: 0,
});

describe('conditionsHold', () => {
    const f = frame([
        mk('a', ParticipantSide.ENEMY, 20),
        mk('b', ParticipantSide.ENEMY, 80),
        mk('c', ParticipantSide.ALLY, 100, CombatStatus.DEAD),
    ]);

    it('empty conditions hold', () => {
        expect(conditionsHold([], f)).toBe(true);
    });

    it('AND of three conditions', () => {
        expect(
            conditionsHold(
                [
                    { type: 'roundAtLeast', n: 3 },
                    {
                        type: 'hpBelow',
                        who: { side: 'enemy' },
                        percent: 50,
                    },
                    { type: 'alive', participantId: 'a' },
                ],
                f
            )
        ).toBe(true);
        expect(
            conditionsHold(
                [
                    { type: 'roundAtLeast', n: 4 },
                    { type: 'alive', participantId: 'a' },
                ],
                f
            )
        ).toBe(false);
    });

    it('all vs any', () => {
        const who = { side: 'enemy' as const };

        expect(
            conditionsHold([{ type: 'hpBelow', who, percent: 50 }], f)
        ).toBe(true);
        expect(
            conditionsHold([{ type: 'hpBelow', who, all: true, percent: 50 }], f)
        ).toBe(false);
        expect(
            conditionsHold([{ type: 'hpAbove', who, percent: 50 }], f)
        ).toBe(true);
        expect(
            conditionsHold([{ type: 'hpAbove', who, all: true, percent: 10 }], f)
        ).toBe(true);
    });

    it('empty set is false', () => {
        expect(
            conditionsHold(
                [{ type: 'hpBelow', who: { participantId: 'zz' }, percent: 50 }],
                f
            )
        ).toBe(false);
    });

    it('alive is false for dead or missing', () => {
        expect(
            conditionsHold([{ type: 'alive', participantId: 'c' }], f)
        ).toBe(false);
        expect(
            conditionsHold([{ type: 'alive', participantId: 'nope' }], f)
        ).toBe(false);
    });
});
