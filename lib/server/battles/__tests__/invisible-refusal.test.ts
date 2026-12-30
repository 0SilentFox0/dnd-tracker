import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import {
    answer,
    at,
    casterOf,
    contextOf,
    D20,
    far,
    FOG,
    MAP,
    mutation,
    near,
    type Over,
    request,
    row,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const bow: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    range: '30 ft',
    attackBonus: 30,
    damageDice: '1d6',
    damageType: 'piercing',
    ammo: { capacity: 3, reload: 1 },
};

const armed = (p: BattleParticipant, range: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        attacks: [{ ...bow, range }],
        ammo: { bow: 2 },
    },
});

const OPEN: Over = { fog: { ...FOG, mode: 'off' } };

const WALLED: Over = {
    ...OPEN,
    map: {
        ...MAP,
        walls: Array.from({ length: MAP.rows }, (_v, y) => `10:${y}:e`),
    },
};

const attack = serverAttackMutation({
    loadPool: async () => ({ units: [], races: [] }),
    loadSpells: async () => [],
});

const veiled = withEffect(far, VEIL);

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: a refusal against an invisible enemy', (_name, rules) => {
    const hero = at(casterOf(rules), 1);

    const actions = {
        attack: (range: string, over: Over) => {
            const participants = [armed(hero, range), near, veiled];

            const ctx = contextOf(rules, participants, over);

            return {
                ctx,
                run: async () =>
                    attack(
                        ctx,
                        attackBodySchema.parse({
                            attackerId: 'hero',
                            attackId: 'bow',
                            targetId: 'far',
                            d20Roll: 15,
                            damageRolls: [4],
                        })
                    ),
            };
        },
        spell: (range: string, over: Over) => {
            const ctx = contextOf(rules, [hero, near, veiled], over);

            return {
                ctx,
                run: async () =>
                    mutation(
                        row({
                            targeting: {
                                kind: 'enemy',
                                range: parseInt(range),
                            },
                        })
                    )(ctx, request(rules, { targetIds: ['far'] })),
            };
        },
    };

    it.each(['attack', 'spell'] as const)(
        'of a %s reads the same out of range and behind a wall, and spends nothing',
        async (kind) => {
            const answers = await Promise.all(
                [
                    actions[kind]('30 ft', OPEN),
                    actions[kind]('600 ft', WALLED),
                ].map(async ({ ctx, run }) => {
                    const before = structuredClone({
                        participants: ctx.participants,
                        pending: ctx.pending,
                    });

                    const told = await answer(run());

                    // a refused mutation returns nothing to save, so what it was given is all that could change
                    expect({
                        participants: ctx.participants,
                        pending: ctx.pending,
                    }).toEqual(before);

                    return told;
                })
            );

            expect(answers[0]).not.toBe('accepted');
            expect(answers[1]).toEqual(answers[0]);
        }
    );
});
