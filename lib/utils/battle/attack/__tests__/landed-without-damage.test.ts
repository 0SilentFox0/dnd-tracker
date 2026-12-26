import { describe, expect, it } from 'vitest';

import { buildBattleActionForMiss } from '../process/actions';

import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { BattleAttack } from '@/types/battle';

const miss = (landed?: true) => {
    const target = placed('t', { x: 1, y: 0 });

    return buildBattleActionForMiss({
        attacker: placed('a', { x: 0, y: 0 }),
        target,
        targetAfter: target,
        attack: { name: 'Fist', type: 'melee' } as unknown as BattleAttack,
        d20Roll: 12,
        attackRoll: { isCriticalFail: false } as AttackRollResult,
        targetAC: 10,
        guaranteedDamage: 0,
        messages: [],
        battleId: 'b',
        currentRound: 1,
        landed,
    });
};

describe('an attack that gives up its damage', () => {
    it('is logged as a hit for nothing, not as a miss', () => {
        const action = miss(true);

        expect(action.actionDetails.isHit).toBe(true);
        expect(JSON.stringify(action)).toContain('battleLog.attack.hit');
        expect(JSON.stringify(action)).not.toContain('battleLog.attack.miss');
    });

    it('leaves a miss a miss', () => {
        const action = miss();

        expect(action.actionDetails.isHit).toBe(false);
        expect(JSON.stringify(action)).toContain('battleLog.attack.miss');
    });
});
