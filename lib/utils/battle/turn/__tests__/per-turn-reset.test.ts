import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    markUsedThisTurn,
    usedThisTurn,
} from '@/systems/d20/rules/attack/weapon-mastery/once';
import type { BattleParticipant } from '@/types/battle';

const named = (id: string): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, basicInfo: { ...p.basicInfo, id } };
};

/** The second of three used something on the first one's turn (an opportunity attack) */
const afterOffTurnUse = () => {
    const first = named('a');

    let second = markUsedThisTurn(named('b'), 'cleave', 1);

    second = {
        ...second,
        battleData: {
            ...second.battleData,
            abilityUsage: { sneak: { battle: 1, round: 1, turn: 1 } },
        },
    };

    const out = advanceTurn({
        participants: [first, named('c'), second],
        pending: [],
        scene: { turnIndex: 0, round: 1, status: 'active', eventSeq: 0 },
        rules: DEFAULT_RULES,
        rng: () => 0.5,
    } as never);

    return out.participants.find((p) => p.basicInfo.id === 'b')!;
};

describe('once per turn outside the own turn', () => {
    it('a mastery used on another turn is free again when the turn passes', () => {
        expect(usedThisTurn(afterOffTurnUse(), 'cleave')).toBe(false);
    });

    it('a per-turn ability limit is restored when the turn passes', () => {
        expect(afterOffTurnUse().battleData.abilityUsage?.sneak).toMatchObject({
            battle: 1,
            round: 1,
            turn: 0,
        });
    });
});
