import { describe, expect, it } from 'vitest';

import {
    diceThrowsOf,
    MAX_INITIATIVE_DICE,
    percentileDice,
} from '@/lib/utils/battle/fx/dice';
import type { BattleAction } from '@/types/battle-actions';

const action = (
    over: Partial<BattleAction> & {
        actionDetails: BattleAction['actionDetails'];
    }
): BattleAction =>
    ({
        id: 'e1',
        battleId: 'b',
        round: 1,
        actionIndex: 7,
        timestamp: new Date(0),
        actorId: 'a',
        actorName: 'Айвен',
        actorSide: 'ally',
        actionType: 'attack',
        targets: [{ participantId: 't', participantName: 'Біс #13' }],
        resultText: '',
        hpChanges: [],
        isCancelled: false,
        ...over,
    }) as BattleAction;

describe('diceThrowsOf', () => {
    it('атака з перевагою: спершу кидок влучання (обраний/відкинутий d20), потім окремо шкода', () => {
        const specs = diceThrowsOf(
            action({
                actionDetails: {
                    diceRolls: [
                        {
                            kind: 'damage',
                            rollerId: 'a',
                            targetId: 't',
                            dice: [{ sides: 8, value: 5 }],
                        },
                        {
                            kind: 'attack',
                            rollerId: 'a',
                            targetId: 't',
                            dice: [
                                { sides: 20, value: 4 },
                                { sides: 20, value: 18, rollerId: 'a', chosen: true },
                            ],
                        },
                    ],
                },
            })
        );

        expect(specs).toEqual([
            {
                seed: 42,
                groups: [
                    [
                        { sides: 20, value: 4, rollerId: 'a', dropped: true },
                        { sides: 20, value: 18, rollerId: 'a', chosen: true },
                    ],
                ],
            },
            { seed: 44, groups: [[{ sides: 8, value: 5, rollerId: 'a' }]] },
        ]);
    });

    it('заклинання: спершу рятунки (не більше 6), потім шкода', () => {
        const saves = Array.from({ length: 8 }, (_, i) => ({
            kind: 'save' as const,
            rollerId: `x${i}`,
            dice: [{ sides: 20 as const, value: i + 1 }],
        }));

        const [save, damage] = diceThrowsOf(
            action({
                actionType: 'spell',
                targets: [],
                actionDetails: {
                    spellName: 'Вогняна куля',
                    diceRolls: [
                        {
                            kind: 'damage',
                            rollerId: 'a',
                            dice: [{ sides: 6, value: 3 }],
                        },
                        ...saves,
                    ],
                },
            })
        );

        expect(save.groups.map((g) => g.length)).toEqual([6]);
        expect(damage.groups).toEqual([[{ sides: 6, value: 3, rollerId: 'a' }]]);
    });

    it('мораль; без diceRolls, скасована або порожня — нічого', () => {
        expect(
            diceThrowsOf(
                action({
                    actionType: 'ability',
                    targets: [],
                    actionDetails: {
                        diceRolls: [
                            {
                                kind: 'morale',
                                rollerId: 'a',
                                dice: [{ sides: 10, value: 9 }],
                            },
                        ],
                    },
                })
            )[0].groups
        ).toEqual([[{ sides: 10, value: 9, rollerId: 'a' }]]);
        expect(diceThrowsOf(action({ actionDetails: {} }))).toEqual([]);
        expect(
            diceThrowsOf(
                action({
                    isCancelled: true,
                    actionDetails: {
                        diceRolls: [
                            {
                                kind: 'morale',
                                rollerId: 'a',
                                dice: [{ sides: 10, value: 1 }],
                            },
                        ],
                    },
                })
            )
        ).toEqual([]);
        expect(
            diceThrowsOf(action({ actionDetails: { diceRolls: [] } }))
        ).toEqual([]);
    });

    it('ініціатива: усі кидки в одній пачці d20', () => {
        const rolls = (n: number) =>
            Array.from({ length: n }, (_, i) => ({
                kind: 'initiative' as const,
                rollerId: `p${i}`,
                dice: [{ sides: 20 as const, value: i + 1 }],
            }));

        const ev = (n: number) =>
            action({
                actionType: 'ability',
                targets: [],
                actionDetails: { diceRolls: rolls(n) },
            });

        const specs = diceThrowsOf(ev(3));

        expect(specs).toHaveLength(1);
        expect(specs[0].groups).toEqual([
            [
                { sides: 20, value: 1, rollerId: 'p0' },
                { sides: 20, value: 2, rollerId: 'p1' },
                { sides: 20, value: 3, rollerId: 'p2' },
            ],
        ]);
        expect(diceThrowsOf(ev(15))[0].groups[0]).toHaveLength(
            MAX_INITIATIVE_DICE
        );
        expect(diceThrowsOf(ev(3))[0].seed).toBe(diceThrowsOf(ev(3))[0].seed);
    });
});

describe('percentileDice', () => {
    it('ділить d100 на десятки й одиниці', () => {
        expect(percentileDice(100)).toEqual([
            { sides: 10, value: 10, tens: true },
            { sides: 10, value: 10, units: true },
        ]);
        expect(percentileDice(70)).toEqual([
            { sides: 10, value: 7, tens: true },
            { sides: 10, value: 10, units: true },
        ]);
        expect(percentileDice(7)).toEqual([
            { sides: 10, value: 10, tens: true },
            { sides: 10, value: 7, units: true },
        ]);
        expect(percentileDice(45)).toEqual([
            { sides: 10, value: 4, tens: true },
            { sides: 10, value: 5, units: true },
        ]);
    });

    it('d100-дія дає пару d10 першою пачкою', () => {
        const pct = {
            roll: 45,
            target: 50,
            sl: 0,
            netSl: 0,
            location: 'body',
            doubles: false,
        } as never;

        const specs = diceThrowsOf(
            action({
                actionDetails: {
                    system: { key: 'wfrp', data: { attack: pct } },
                },
            })
        );

        expect(specs).toHaveLength(1);
        expect(specs[0].groups[0]).toEqual(
            percentileDice(45).map((d) => ({ ...d, rollerId: 'a' }))
        );
    });

    it('P9: лише каст або чужий ключ — без кидка d100', () => {
        const cast = {
            roll: 45,
            target: 50,
            sl: 0,
            cn: 3,
            channelled: 0,
            armourSl: 0,
            doubles: false,
            outcome: 'failure',
            overcastSteps: 0,
            miscast: null,
        };

        expect(
            diceThrowsOf(
                action({
                    actionDetails: { system: { key: 'wfrp', data: { cast } } },
                })
            )
        ).toEqual([]);
        expect(
            diceThrowsOf(
                action({
                    actionDetails: {
                        system: { key: 'zzz', data: { attack: { roll: 45 } } },
                    },
                })
            )
        ).toEqual([]);
    });

    it('d20-дія без змін', () => {
        expect(
            diceThrowsOf(
                action({
                    actionDetails: {
                        diceRolls: [
                            {
                                kind: 'attack',
                                rollerId: 'a',
                                dice: [{ sides: 20, value: 9 }],
                            },
                        ],
                    },
                })
            )
        ).toHaveLength(1);
    });
});
