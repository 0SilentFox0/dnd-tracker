import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    markUsedThisTurn,
    usedThisTurn,
} from '@/systems/d20/rules/attack/weapon-mastery/once';
import type { BattleParticipant } from '@/types/battle';

const named = (id: string): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, basicInfo: { ...p.basicInfo, id } };
};

/** The second of three used something on the first one's turn (an opportunity attack) */
const afterOffTurnUse = () => {
    const first = named('a');

    let second = markUsedThisTurn(named('b'), 'cleave', 1);

    second = {
        ...second,
        battleData: {
            ...second.battleData,
            abilityUsage: { sneak: { battle: 1, round: 1, turn: 1 } },
        },
    };

    const out = advanceTurn({
        participants: [first, named('c'), second],
        pending: [],
        scene: { turnIndex: 0, round: 1, status: 'active', eventSeq: 0 },
        rules: DEFAULT_RULES,
        rng: () => 0.5,
    } as never);

    return out.participants.find((p) => p.basicInfo.id === 'b')!;
};

describe('once per turn outside the own turn', () => {
    it('a mastery used on another turn is free again when the turn passes', () => {
        expect(usedThisTurn(afterOffTurnUse(), 'cleave')).toBe(false);
    });

    it('a per-turn ability limit is restored when the turn passes', () => {
        expect(afterOffTurnUse().battleData.abilityUsage?.sneak).toMatchObject({
            battle: 1,
            round: 1,
            turn: 0,
        });
    });
});

const limited = (key: string, limits: object) => ({
    key,
    limits,
    source: { type: 'race', id: 'r' },
    trigger: { event: 'passive' },
    effects: [],
});

/** `b` spends every limit on `a`'s turn; turns then pass until `turns` of them ended */
const holdingAfter = (turns: number) => {
    const b = named('b');

    const spent = { battle: 1, round: 1, turn: 1 };

    let order: BattleParticipant[] = [
        named('a'),
        named('c'),
        {
            ...b,
            battleData: {
                ...b.battleData,
                resolvedAbilities: [
                    limited('presence', { perTurn: 1, legendaryCost: 1 }),
                    limited('aim', { perTurn: 1, untilOwnTurn: true }),
                    limited('sneak', { perTurn: 1 }),
                ] as never,
                abilityUsage: {
                    presence: spent,
                    aim: spent,
                    sneak: spent,
                    'spell:hex': spent,
                },
            },
        },
    ];

    let turnIndex = 0;

    for (let i = 0; i < turns; i++) {
        const out = advanceTurn({
            participants: order,
            pending: [],
            scene: { turnIndex, round: 1, status: 'active', eventSeq: 0 },
            rules: DEFAULT_RULES,
            rng: () => 0.5,
        } as never);

        order = out.participants;
        turnIndex = out.scene.turnIndex ?? turnIndex;
    }

    const usage = order.find((p) => p.basicInfo.id === 'b')!.battleData
        .abilityUsage!;

    return Object.fromEntries(
        Object.entries(usage).map(([key, u]) => [key, u.turn])
    );
};

describe('a limit that lasts until the own turn', () => {
    it("stays spent after another creature's turn: legendary, flagged and spell limits", () => {
        expect(holdingAfter(1)).toEqual({
            presence: 1,
            aim: 1,
            sneak: 0,
            'spell:hex': 1,
        });
    });

    it("is free when the owner's own turn starts", () => {
        expect(holdingAfter(2)).toEqual({
            presence: 0,
            aim: 0,
            sneak: 0,
            'spell:hex': 0,
        });
    });
});

describe('a limit of an ability lent by an effect', () => {
    it("waits for the holder's own turn too", () => {
        const b = named('b');

        const holder: BattleParticipant = {
            ...b,
            battleData: {
                ...b.battleData,
                activeEffects: [
                    {
                        id: 'g',
                        name: 'g',
                        type: 'buff',
                        duration: 3,
                        effects: [],
                        granted: {
                            casterId: 'c',
                            abilities: [
                                limited('lent', {
                                    perTurn: 1,
                                    untilOwnTurn: true,
                                }),
                            ],
                        },
                    } as never,
                ],
                abilityUsage: { lent: { battle: 1, round: 1, turn: 1 } },
            },
        };

        const out = advanceTurn({
            participants: [named('a'), named('c'), holder],
            pending: [],
            scene: { turnIndex: 0, round: 1, status: 'active', eventSeq: 0 },
            rules: DEFAULT_RULES,
            rng: () => 0.5,
        } as never);

        const after = out.participants.find((p) => p.basicInfo.id === 'b')!;

        expect(after.battleData.abilityUsage?.lent.turn).toBe(1);
    });
});
