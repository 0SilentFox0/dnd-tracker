import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { SimSide } from '@/lib/utils/battle/simulation/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export const SWORD: BattleAttack = {
    id: 'sword',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 7,
    damageDice: '1d6',
    damageType: 'slashing',
};

export function duelist(
    id: string,
    side: ParticipantSide,
    { hp = 20, attacks = [SWORD] } = {}
): BattleParticipant {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id,
            sourceId: id,
            side,
            controlledBy: 'dm',
        },
        combatStats: { ...base.combatStats, maxHp: hp, currentHp: hp },
        battleData: { ...base.battleData, attacks },
    };
}

export const duel = (over: Partial<SimSide> = {}): SimSide => ({
    rules: DEFAULT_RULES,
    fighters: [
        duelist('a', ParticipantSide.ALLY),
        duelist('b', ParticipantSide.ENEMY),
    ],
    inputs: {},
    ...over,
});
