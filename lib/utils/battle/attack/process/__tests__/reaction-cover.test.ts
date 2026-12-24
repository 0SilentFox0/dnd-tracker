import { describe, expect, it } from 'vitest';

import { processAttack } from '../run';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { D20 } from '@/lib/utils/battle/reaction/__tests__/helpers';
import type { BattleAttack } from '@/types/battle';

const BOW: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    attackBonus: 7,
    damageDice: '1d8',
    damageType: 'piercing',
};

const shield = Object.assign(() => undefined, {
    react: () => ({
        reacted: ['t'],
        modifiers: { t: [{ kind: 'modifyStat', stat: 'armor', flat: 5 }] },
    }),
}) as unknown as CritPicker;

const shoot = (over: { d20: number; coverAc?: number; crit?: CritPicker }) => {
    const attacker = placed('a', {
        side: ParticipantSide.ENEMY,
        hp: 20,
        attacks: [BOW],
    });

    const base = placed('t', { side: ParticipantSide.ALLY, hp: 20 });

    const target = {
        ...base,
        combatStats: { ...base.combatStats, armorClass: 15 },
    };

    const r = processAttack({
        attacker,
        target,
        attack: BOW,
        d20Roll: over.d20,
        damageRolls: [2],
        allParticipants: [attacker, target],
        currentRound: 1,
        battleId: 'b',
        rules: D20,
        rng: () => 0.5,
        coverAc: over.coverAc,
        crit: over.crit,
    });

    return { hit: r.success, total: r.attackRoll.totalAttackValue };
};

describe('a reaction to a hit behind cover', () => {
    it('adds to the cover instead of replacing it', () => {
        const open = shoot({ d20: 12, coverAc: 5 });

        // AC 15 + 5 for cover; the reaction makes it 25
        expect(open.hit).toBe(true);
        expect(open.total).toBe(22);

        expect(shoot({ d20: 12, coverAc: 5, crit: shield }).hit).toBe(false);
    });

    it('without cover the same roll still beats the reaction', () => {
        expect(shoot({ d20: 12, crit: shield }).hit).toBe(true);
    });
});
