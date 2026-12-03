import { describe, expect, it } from 'vitest';

import { BattleStatus, CombatStatus } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { withPlacement } from '@/lib/utils/battle/pipeline/post-mutation';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack } from '@/types/battle';

const rules = {
    ...DEFAULT_RULES,
    concentration: { enabled: true, dcCap: null },
};

const claw: BattleAttack = {
    id: 'granted:cast-1:0',
    name: 'Claw',
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
} as BattleAttack;

describe('granted attack sync order', () => {
    it('drops the attack in the same mutation that clears its fallen holder effects', () => {
        const base = makeParticipant({ id: 'a', hp: 0 });

        const ally = {
            ...base,
            combatStats: { ...base.combatStats, status: CombatStatus.DEAD },
            battleData: {
                ...base.battleData,
                attacks: [claw],
                activeEffects: [makeEffect('fx', { grantedAttacks: [claw] })],
            },
        };

        const participants = [ally];

        const result: MutationResult = { participants, pending: [], events: [] };

        const out = withPlacement(
            null,
            { status: BattleStatus.ACTIVE, round: 2, participants },
            result,
            false,
            rules
        );

        const [after] = out.participants;

        expect(after.battleData.activeEffects).toHaveLength(0);
        expect(after.battleData.attacks.some((a) => a.id === claw.id)).toBe(
            false
        );
    });
});
