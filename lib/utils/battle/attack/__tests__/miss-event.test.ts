import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack } from '@/types/battle';

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const onMiss = resolved({
    trigger: { event: 'miss', role: 'attacker' },
    effects: [{ kind: 'tempHp', amount: 3, target: 'self' }],
});

function strike(d20Roll: number, rng = seq(0.25, 0.5)) {
    const p = makeParticipant({ id: 'a', abilities: [onMiss] });

    const attacker = {
        ...p,
        battleData: { ...p.battleData, attacks: [sword] },
    };

    const target = makeParticipant({
        id: 't',
        side: ParticipantSide.ENEMY,
        hp: 50,
        maxHp: 50,
    });

    return processAttack({
        rules: DEFAULT_RULES,
        attacker,
        target,
        attack: sword,
        d20Roll,
        damageRolls: [4],
        allParticipants: [attacker, target],
        currentRound: 1,
        battleId: 'b',
        rng,
    });
}

describe('miss event from a weapon attack', () => {
    it('fires exactly once on a plain miss', () => {
        const r = strike(3);

        expect(r.attackerUpdated.combatStats.tempHp).toBe(3);
    });

    it('fires exactly once on a natural 1 with a critical effect', () => {
        const r = strike(1);

        expect(r.attackRoll.criticalEffect).toBeDefined();
        expect(r.attackerUpdated.combatStats.tempHp).toBe(3);
    });

    it('does not fire on a hit', () => {
        const r = strike(15);

        expect(r.attackerUpdated.combatStats.tempHp).toBe(0);
    });
});
