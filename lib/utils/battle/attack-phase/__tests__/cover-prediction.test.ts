import { describe, expect, it } from 'vitest';

import { runAttackPhase } from '../run-attack-phase';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { predictAttack } from '@/lib/utils/battle/attack/bonus';
import { rollOutcomeOf } from '@/lib/utils/battle/flows/attack/roll-outcome';
import { shotObstacle } from '@/lib/utils/battle/grid';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleAttack } from '@/types/battle';

const rules = parseRules(initialRules({ key: 'dnd5e' }));

const BOW: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    attackBonus: 7,
    damageDice: '1d8',
    damageType: 'piercing',
    range: '80',
};

const scene = (cover?: 'half' | 'threeQuarters') => {
    const map = testMap(12, 12, {
        ...(cover && {
            terrain: { '6:5': { kind: 'feature' as const, cover } },
        }),
    });

    const attacker = placed('a', {
        side: ParticipantSide.ALLY,
        at: { x: 1, y: 5 },
        attacks: [BOW],
    });

    const base = placed('t', { at: { x: 8, y: 5 } });

    const target = {
        ...base,
        combatStats: { ...base.combatStats, armorClass: 12 },
    };

    return { map, attacker, target, order: [attacker, target] };
};

describe('the attack wizard and the server count the same cover', () => {
    it.each([
        ['none', undefined, 12],
        ['half', 'half', 14],
        ['three quarters', 'threeQuarters', 17],
    ] as const)('%s', (_name, cover, ac) => {
        const { map, attacker, target, order } = scene(cover);

        const predicted = predictAttack(attacker, target, BOW, order, {
            rules,
            map,
        });

        expect(predicted.targetAC).toBe(ac);

        for (const d20 of [5, 6, 7, 8, 9, 10, 11]) {
            const shown = rollOutcomeOf(
                attacker,
                target,
                BOW,
                { order, round: 1, map, rules },
                { d20, mode: 'normal' }
            );

            const { finalInitiativeOrder } = runAttackPhase({
                battle: {
                    initiativeOrder: order,
                    currentRound: 1,
                    currentTurnIndex: 0,
                },
                data: {
                    attackerId: 'a',
                    targetId: 't',
                    attackId: 'bow',
                    d20Roll: d20,
                    damageRolls: [4],
                },
                battleId: 'b',
                userId: 'dm',
                isDM: true,
                map,
                rules,
            });

            const hp = finalInitiativeOrder.find(
                (p) => p.basicInfo.id === 't'
            )?.combatStats.currentHp;

            expect([d20, hp !== 200]).toEqual([d20, shown === 'hit']);
        }
    });

    it('an obstacle does not halve the damage where the terrain already covers', () => {
        const blocked = (cover?: 'half') => {
            const { map, attacker, target, order } = scene(cover);

            const between = placed('m', { at: { x: 4, y: 5 } });

            return shotObstacle(map, [...order, between], attacker, target);
        };

        expect(blocked()).toEqual(['4:5']);
        expect(blocked('half')).toBeNull();
    });
});
