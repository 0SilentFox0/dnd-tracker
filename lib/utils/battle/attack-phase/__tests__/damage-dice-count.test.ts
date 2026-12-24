import { describe, expect, it } from 'vitest';

import type { AttackPhaseInput } from '../phase-types';
import { runAttackPhase } from '../run-attack-phase';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const DOUBLE_DICE = parseRules({
    ...DEFAULT_RULES,
    criticals: { ...DEFAULT_RULES.criticals, doubleDice: true, effects: false },
});

const weapon = (over: Partial<BattleAttack> = {}): BattleAttack => ({
    id: 'w',
    name: 'w',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '2d6',
    damageType: 'slashing',
    ...over,
});

const burst = weapon({
    type: AttackType.RANGED,
    targetType: 'aoe',
    maxTargets: 2,
});

const attackerWith = (attack: BattleAttack): BattleParticipant => {
    const p = makeParticipant({ id: 'a' });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType: 'unit' },
        battleData: { ...p.battleData, attacks: [attack] },
    };
};

const foe = (
    id: string,
    abilities: ReturnType<typeof resolved>[] = []
): BattleParticipant =>
    makeParticipant({
        id,
        side: ParticipantSide.ENEMY,
        hp: 500,
        maxHp: 500,
        abilities,
    });

const run = (
    attack: BattleAttack,
    data: Partial<AttackPhaseInput['data']>,
    over: Partial<AttackPhaseInput> = {},
    foes = [foe('t1'), foe('t2')]
) => {
    const r = runAttackPhase({
        rules: DOUBLE_DICE,
        battle: {
            initiativeOrder: [attackerWith(attack), ...foes],
            currentRound: 1,
            currentTurnIndex: 0,
        },
        data: { attackerId: 'a', damageRolls: [], ...data },
        battleId: 'b',
        userId: 'u',
        isDM: true,
        rng: seq(0.5),
        ...over,
    });

    const lost = (id: string) =>
        500 -
        (r.finalInitiativeOrder.find((p) => p.basicInfo.id === id)?.combatStats
            .currentHp ?? 0);

    return { lost: [lost('t1'), lost('t2')], actions: r.allBattleActions };
};

const single = (attackRoll: number, damageRolls: number[]) =>
    run(weapon(), { targetId: 't1', attackRoll, damageRolls });

const multi = (attackRolls: number[], damageRolls: number[]) =>
    run(burst, { targetIds: ['t1', 't2'], attackRolls, damageRolls });

describe('single target', () => {
    it('a doubled set on a normal hit counts as one set', () => {
        expect(single(15, [6, 5, 6, 6]).lost).toEqual(single(15, [6, 5]).lost);
    });

    it('a crit keeps both sets the client rolled', () => {
        const [crit] = single(20, [6, 5, 4, 3]).lost;

        const [plain] = single(15, [6, 5]).lost;

        expect(crit - plain).toBe(4 + 3);
    });

    it('a crit the client did not predict gets the second set from the server', () => {
        const [crit] = single(20, [6, 5]).lost;

        const [plain] = single(15, [6, 5]).lost;

        expect(crit - plain).toBe(4 + 4);
    });

    it('the recorded damage dice are the ones that count', () => {
        const { actions } = single(15, [6, 5, 6, 6]);

        expect(
            actions[0].actionDetails.damageRolls?.flatMap((r) => r.results)
        ).toEqual([6, 5]);
    });
});

describe('a miss the client predicted that the server calls a hit', () => {
    const counting = () => {
        const state = { calls: 0 };

        return {
            state,
            rng: () => {
                state.calls += 1;

                return 0.5;
            },
        };
    };

    it('the server rolls the weapon dice', () => {
        const { lost, actions } = single(15, []);

        // rng 0.5 rolls 4 on each d6
        expect(lost).toEqual(single(15, [4, 4]).lost);
        expect(
            actions[0].actionDetails.damageRolls?.flatMap((r) => r.results)
        ).toEqual([4, 4]);
        expect(JSON.stringify(actions[0])).toContain(
            'battleLog.attack.serverDamageDice'
        );
        expect(
            actions[0].actionDetails.diceRolls
                ?.find((g) => g.kind === 'damage')
                ?.dice.every((d) => d.server)
        ).toBe(true);
    });

    it('a crit still gets both sets', () => {
        expect(single(20, []).lost).toEqual(single(20, [4, 4, 4, 4]).lost);
    });

    it('a real miss rolls nothing', () => {
        const callsFor = (attackRoll: number, damageRolls: number[]) => {
            const { state, rng } = counting();

            run(
                weapon(),
                { targetId: 't1', attackRoll, damageRolls },
                { rng }
            );

            return state.calls;
        };

        expect(callsFor(2, [])).toBe(callsFor(2, [6, 5]));
        expect(callsFor(15, [])).toBe(callsFor(15, [6, 5]) + 2);
    });

    it('an area attack: the only hit gets its own set', () => {
        expect(multi([15, 2], []).lost).toEqual(multi([15, 2], [4, 4]).lost);
    });
});

describe('shared pool of an area attack', () => {
    it('honest dice of every hit are kept', () => {
        const both = multi([15, 15], [6, 5, 4, 3]);

        const one = multi([15, 2], [6, 5]);

        expect(both.lost[0]).toBeGreaterThan(one.lost[0]);
        expect(both.lost[0]).toBe(both.lost[1]);
        expect(one.lost[1]).toBe(0);
    });

    it('dice of a target the server calls a miss are dropped', () => {
        expect(multi([15, 2], [6, 5, 6, 6]).lost).toEqual(
            multi([15, 2], [6, 5]).lost
        );
    });

    it('doubled dice without a crit are dropped', () => {
        expect(multi([15, 15], [6, 5, 4, 3, 6, 6, 6, 6]).lost).toEqual(
            multi([15, 15], [6, 5, 4, 3]).lost
        );
    });

    it('a crit on one target keeps three sets', () => {
        const three = multi([20, 15], [6, 5, 4, 3, 2, 1]);

        expect(multi([20, 15], [6, 5, 4, 3, 2, 1, 6, 6]).lost).toEqual(
            three.lost
        );
        expect(three.lost[1]).toBeGreaterThan(
            multi([20, 15], [6, 5, 4, 3]).lost[1]
        );
    });

    it('a held die that turns a miss into a hit keeps the dice of that hit', () => {
        const rescue = Object.assign(() => undefined, {
            rider: ({ needed, total }: { needed: number; total: number }) => ({
                bonus: needed - total,
                die: 20,
            }),
        });

        const crit = Object.assign(() => undefined, {
            ...rescue,
            dry: () => rescue,
        });

        expect(
            run(
                burst,
                {
                    targetIds: ['t1', 't2'],
                    attackRolls: [15, 3],
                    damageRolls: [6, 5, 4, 3],
                },
                { crit }
            ).lost
        ).toEqual(multi([15, 15], [6, 5, 4, 3]).lost);
    });
});

describe('blast on the map', () => {
    it('targets the server adds do not let the client send more dice', () => {
        const at = (p: BattleParticipant, x: number) => ({
            ...p,
            battleData: { ...p.battleData, position: { x, y: 5 } },
        });

        const grenade = weapon({
            type: AttackType.RANGED,
            targetType: 'aoe',
            blastRadius: 1,
        });

        const thrown = (damageRolls: number[]) =>
            run(
                grenade,
                { targetId: 't1', attackRoll: 15, damageRolls },
                {
                    map: testMap(),
                    battle: {
                        initiativeOrder: [
                            at(attackerWith(grenade), 1),
                            at(foe('t1'), 5),
                            at(foe('t2'), 6),
                        ],
                        currentRound: 1,
                        currentTurnIndex: 0,
                    },
                }
            ).lost;

        const honest = thrown([6, 5]);

        expect(honest.every((l) => l > 0)).toBe(true);
        expect(thrown([6, 5, 6, 6])).toEqual(honest);
    });
});

describe('volley', () => {
    it('spare dice never reach a strike: each hit takes its own set', () => {
        const bow = weapon({ type: AttackType.RANGED, maxTargets: 2 });

        const shoot = (damageRolls: number[]) =>
            run(bow, {
                targetIds: ['t1', 't2'],
                attackRolls: [15, 15],
                damageRolls,
            }).lost;

        expect(shoot([6, 5, 4, 3, 6, 6, 6, 6])).toEqual(shoot([6, 5, 4, 3]));
    });

    it('a weapon without a readable formula still gives one die per hit', () => {
        const odd = weapon({
            type: AttackType.RANGED,
            maxTargets: 2,
            damageDice: '1d6 cold',
        });

        const lost = run(odd, {
            targetIds: ['t1', 't2'],
            attackRolls: [15, 15],
            damageRolls: [6, 1],
        }).lost;

        expect(lost[0] - lost[1]).toBe(5);
    });
});
