import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { computeHitDamage } from '@/lib/utils/battle/attack/process/compute';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack } from '@/types/battle';

const sword: BattleAttack = {
    id: 's',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d8',
    damageType: 'slashing',
};

const resist = resolved({
    trigger: { event: 'passive' },
    effects: [
        { kind: 'flag', flag: 'resistance', damageType: 'slashing', percent: 50 },
    ],
});

const ignore = resolved(
    {
        trigger: { event: 'passive' },
        effects: [{ kind: 'flag', flag: 'ignoreResistance', damageTypes: ['physical'] }],
    },
    { id: 'i' }
);

const target = makeParticipant({
    id: 't',
    side: ParticipantSide.ENEMY,
    hp: 99,
    maxHp: 99,
    abilities: [resist],
});

const hit = (abilities: ReturnType<typeof resolved>[]) => {
    const attacker = makeParticipant({ id: 'a', abilities });

    return computeHitDamage({
        rules: DEFAULT_RULES,
        attacker,
        target,
        attack: sword,
        damageRolls: [8],
        allParticipants: [attacker, target],
        attackRoll: { isCritical: false },
        currentRound: 1,
    });
};

describe('ignoreResistance on weapon hits', () => {
    it('removes partial resistance only for the flag owner', () => {
        const plain = hit([]);

        const ignoring = hit([ignore]);

        expect(plain.resistanceResult.resistanceApplied).toBe(true);
        expect(ignoring.resistanceResult.resistanceApplied).toBe(false);
        expect(ignoring.totalFinalDamage).toBeGreaterThan(plain.totalFinalDamage);
    });
});
