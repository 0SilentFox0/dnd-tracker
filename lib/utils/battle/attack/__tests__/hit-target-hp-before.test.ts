import { describe, expect, it } from 'vitest';

import { SWORD, swordUnit } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const slayer = resolved({
    id: 'slayer',
    name: 'Slayer',
    trigger: { event: 'hit', role: 'attacker' },
    condition: {
        type: 'not',
        condition: { type: 'hpAbove', who: 'eventTarget', percent: 100 },
    },
    effects: [{ kind: 'dealDamage', amount: 10, target: 'eventTarget' }],
} as never);

const hpLost = (wounds: number) => {
    const target = swordUnit('a', ParticipantSide.ALLY);

    target.combatStats.maxHp = 100;
    target.combatStats.currentHp = 100 - wounds;

    let n = 0;

    const rng = () => (n++ === 0 ? 0.85 : 0);

    const flow = {
        ps: [target, swordUnit('d', ParticipantSide.ENEMY, [slayer])],
        messages: [],
        summons: [],
        ctx: { round: 1, rng, rules: DEFAULT_RULES },
    };

    resolveServerAttack({
        flow,
        attackerId: 'd',
        targetId: 'a',
        attack: SWORD,
        currentRound: 1,
        battleId: 'b1',
        rng,
        label: 'readied',
    });

    const after = flow.ps.find((p) => p.basicInfo.id === 'a')!.combatStats;

    return 100 - wounds - after.currentHp;
};

describe('a condition on the hit target reads its HP before the hit', () => {
    it('the full-HP target gets no extra damage, the wounded one does', () => {
        expect(hpLost(30) - hpLost(0)).toBe(10);
    });
});
