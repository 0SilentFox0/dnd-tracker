/** The ready counter blow plays every fight as the retaliation module did: `recorded.json` was written by it */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
    type Base,
    digestOf,
    Fight,
    passiveFlag,
    rally,
    rulesFor,
    unit,
    type UnitSpec,
    withWolf,
    WOLF_ID,
} from './kit';
import RECORDED from './recorded.json';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { AttackType } from '@/lib/constants/battle';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    CRITICAL_FAIL_EFFECTS,
    CRITICAL_SUCCESS_EFFECTS,
} from '@/systems/d20/rules/crit/attack-table';
import { coreActionMutation } from '@/systems/d20/server/battle/core-action-mutation';
import { createLegendaryMutation } from '@/systems/d20/server/battle/legendary/mutation';
import type { BattleParticipant } from '@/types/battle';

type Recorded = Record<
    Base,
    {
        cases: Record<string, string>;
        crit: Record<string, string[]>;
        random: string[];
    }
>;

beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});

interface Case {
    name: string;
    seed?: number;
    setup: (
        rules: Ruleset
    ) => BattleParticipant[] | Promise<BattleParticipant[]>;
    play: (f: Fight) => Promise<unknown>;
    /** Strikes each listed participant answered with */
    answers?: Record<string, number>;
}

async function fight(base: Base, c: Case, seed = c.seed): Promise<Fight> {
    const rules = rulesFor(base);

    const f = new Fight(rules, await c.setup(rules), seed);

    await c.play(f);

    return f;
}

const units =
    (...specs: UnitSpec[]) =>
    (rules: Ruleset) =>
        specs.map((s) => unit(rules, s));

const hero = (over: Partial<UnitSpec> = {}): UnitSpec => ({
    id: 'a',
    hero: true,
    ...over,
});

const foe = (over: Partial<UnitSpec> = {}): UnitSpec => ({
    id: 'd',
    enemy: true,
    ...over,
});

const hit =
    (attackerId: string, targetIds = ['d'], attackId = 'sword', d20Roll = 15) =>
    (f: Fight) =>
        f.attack({ attackerId, targetIds, attackId, d20Roll });

/** Attackers take their turns one after another; `d` has no turn before them */
const inTurns =
    (...ids: string[]) =>
    async (f: Fight) => {
        for (const id of ids) {
            await hit(id)(f);
            await f.endTurn();
        }
    };

const crowd = (ids: string[], d: Partial<UnitSpec>) =>
    units(...ids.map((id) => hero({ id, hp: 200 })), foe({ hp: 200, ...d }));

const extra = (count: number) => passiveFlag('extraRetaliations', { count });

const thorns = passiveFlag('thorns', {
    damage: 500,
    damageType: 'piercing',
    attackKinds: [AttackType.MELEE],
});

const counterShot = passiveFlag('counterAttack', {
    attackKinds: [AttackType.RANGED],
    bonusPercent: 50,
});

const pair = (d: Partial<UnitSpec> = {}, a: Partial<UnitSpec> = {}) =>
    units(hero(a), foe(d));

/** The first participant has `n` attacks this turn */
const withAttacks =
    (n: number, setup: (rules: Ruleset) => BattleParticipant[]) =>
    (rules: Ruleset) =>
        setup(rules).map((p, i) =>
            i === 0 && n > 1
                ? {
                      ...p,
                      battleData: { ...p.battleData, attacksLeft: n },
                      actionFlags: { ...p.actionFlags, hasUsedAction: true },
                  }
                : p
        );

const inARow = async (f: Fight, n: number) => {
    for (let i = 0; i < n; i++) await hit('a')(f);
};

const legendary = createLegendaryMutation({ spell: vi.fn() });

const onMap = (f: Fight) => {
    f.ctx = {
        ...f.ctx,
        meta: {
            ...f.ctx.meta,
            map: { cols: 10, rows: 5, background: null, opacity: 0.3 },
        },
    };
};

const placed = (specs: UnitSpec[]) => (rules: Ruleset) =>
    units(...specs)(rules).map((p, i) => ({
        ...p,
        combatStats: { ...p.combatStats, speed: 30 },
        battleData: { ...p.battleData, position: { x: i, y: 0 } },
    }));

const wolfFight = async (rules: Ruleset) => {
    const order = units(hero(), foe({ id: 'owner' }))(rules);

    return [...order, await withWolf(rules, order, 'owner')];
};

const CASES: Case[] = [
    // one volley strikes each target once: a series is a volley over several targets
    ...[1, 2, 3].map(
        (n): Case => ({
            name: `a series of ${n} strikes is answered by the first target only`,
            setup: units(hero(), foe(), foe({ id: 'e' }), foe({ id: 'f' })),
            play: hit('a', ['d', 'e', 'f'].slice(0, n), 'flail'),
            answers: { d: 1, e: 0, f: 0 },
        })
    ),
    ...[1, 2, 3].map(
        (n): Case => ({
            name: `${n} attacks of one action on one target`,
            setup: withAttacks(n, pair({ hp: 200 }, { hp: 200 })),
            play: (f) => inARow(f, n),
            answers: { d: 1 },
        })
    ),
    {
        name: 'three attacks of one action against extra answers',
        setup: withAttacks(
            3,
            pair({ hp: 200, abilities: [extra(1)] }, { hp: 200 })
        ),
        play: (f) => inARow(f, 3),
        answers: { d: 2 },
    },
    {
        name: 'a ranged attack is not answered',
        setup: pair(),
        play: hit('a', ['d'], 'bow'),
        answers: { d: 0 },
    },
    {
        name: 'counterAttack answers a ranged attack',
        setup: pair({ abilities: [counterShot] }),
        play: hit('a', ['d'], 'bow'),
        answers: { d: 1 },
    },
    {
        name: 'noRetaliation',
        setup: pair({}, { abilities: [passiveFlag('noRetaliation')] }),
        play: hit('a'),
        answers: { d: 0 },
    },
    {
        name: 'extraRetaliations 1',
        setup: crowd(['a', 'b', 'c'], { abilities: [extra(1)] }),
        play: inTurns('a', 'b', 'c'),
        answers: { d: 2 },
    },
    {
        name: 'extraRetaliations 2',
        setup: crowd(['a', 'b', 'c', 'e'], { abilities: [extra(2)] }),
        play: inTurns('a', 'b', 'c', 'e'),
        answers: { d: 3 },
    },
    {
        name: 'the own turn brings the answer back',
        setup: crowd(['a', 'b'], {}),
        play: async (f) => {
            await inTurns('a', 'b')(f);
            await f.endTurn();
            await hit('a')(f);
        },
        answers: { d: 2 },
    },
    {
        name: 'unlimitedRetaliation with a spent reaction',
        setup: crowd(['a', 'b', 'c'], {
            abilities: [passiveFlag('unlimitedRetaliation')],
            reactionSpent: true,
        }),
        play: inTurns('a', 'b', 'c'),
        answers: { d: 3 },
    },
    {
        name: 'a spent reaction',
        setup: pair({ reactionSpent: true }),
        play: hit('a'),
        answers: { d: 0 },
    },
    {
        name: 'a reaction refreshed by an ally outside the own turn',
        setup: units(
            hero(),
            foe({ id: 'cleric', abilities: [rally] }),
            hero({ id: 'b' }),
            foe()
        ),
        play: inTurns('a', 'cleric', 'b'),
        answers: { d: 2 },
    },
    {
        name: 'the owner falls',
        setup: pair({ hp: 3 }),
        play: hit('a'),
        answers: { d: 0 },
    },
    {
        name: 'the attacker falls to thorns',
        setup: pair({ abilities: [thorns] }),
        play: hit('a'),
        answers: { d: 0 },
    },
    {
        name: 'thorns that leave the attacker standing',
        setup: pair(
            {
                abilities: [
                    passiveFlag('thorns', {
                        damage: 2,
                        damageType: 'piercing',
                        attackKinds: [AttackType.MELEE],
                    }),
                ],
            },
            {}
        ),
        play: hit('a'),
        answers: { d: 1 },
    },
    {
        name: 'the answer downs the attacker in the middle of a series',
        setup: pair({ hp: 200 }, { hp: 1 }),
        play: hit('a', ['d', 'd', 'd'], 'flail'),
        answers: { d: 1 },
    },
    {
        name: 'NO_REACTION does not stop the answer',
        setup: (rules) =>
            units(
                hero(),
                foe()
            )(rules).map((p, i) =>
                i === 0
                    ? p
                    : {
                          ...p,
                          battleData: {
                              ...p.battleData,
                              activeEffects: [
                                  makeEffect('nr', {
                                      type: 'debuff',
                                      effects: [
                                          { type: 'no_reaction', value: 1 },
                                      ],
                                  }),
                              ],
                          },
                      }
            ),
        play: hit('a'),
        answers: { d: 1 },
    },
    {
        name: 'a readied attack is not answered',
        setup: (rules) =>
            units(
                hero({ id: 'x' }),
                hero(),
                foe()
            )(rules).map((p) =>
                p.basicInfo.id === 'a'
                    ? {
                          ...p,
                          battleData: {
                              ...p.battleData,
                              readied: { kind: 'attack', round: 1 },
                          },
                      }
                    : p
            ),
        play: async (f) => {
            await f.run((ctx) =>
                coreActionMutation(ctx, {
                    action: 'readiedAttack',
                    participantId: 'a',
                    targetId: 'd',
                })
            );
        },
        answers: { d: 0 },
    },
    {
        name: 'a legendary attack is not answered',
        setup: (rules) =>
            units(
                hero(),
                foe({ id: 'dragon' })
            )(rules).map((p, i) =>
                i === 0
                    ? p
                    : {
                          ...p,
                          battleData: {
                              ...p.battleData,
                              legendary: {
                                  actions: 3,
                                  actionsLeft: 3,
                                  resistLeft: 0,
                              },
                          },
                      }
            ),
        play: async (f) => {
            await f.run((ctx) =>
                legendary(ctx, {
                    participantId: 'dragon',
                    option: { kind: 'attack', attackIndex: 0, targetId: 'a' },
                })
            );
        },
        answers: { a: 0 },
    },
    {
        name: 'an opportunity attack on a move is not answered',
        setup: placed([hero(), foe()]),
        play: async (f) => {
            onMap(f);

            const step = await f.run((ctx) =>
                moveMutation(ctx, { participantId: 'a', to: { x: 0, y: 4 } })
            );

            expect(
                step.events
                    .filter((e) =>
                        ['retaliation', 'opportunity'].includes(e.type)
                    )
                    .map((e) => [e.actorId, e.type])
            ).toEqual([['d', 'opportunity']]);
        },
        // a strike for leaving reach is no answer
        answers: { d: 0, a: 0 },
    },
    {
        name: 'a summoned creature answers',
        setup: wolfFight,
        play: hit('a', [WOLF_ID]),
        answers: { [WOLF_ID]: 1 },
    },
    {
        name: 'a summoned creature is answered',
        setup: wolfFight,
        play: async (f) => {
            await f.endTurn();
            await f.endTurn();
            await f.attack({
                attackerId: WOLF_ID,
                targetIds: ['a'],
                attackId: f.get(WOLF_ID).battleData.attacks[0].id,
                d20Roll: 15,
            });
        },
        answers: { a: 1 },
    },
];

describe.each(['homm', 'dnd5e'] as Base[])('counter blow in %s', (base) => {
    const expected = (RECORDED as unknown as Recorded)[base];

    it.each(CASES)('$name', async (c) => {
        const f = await fight(base, c);

        for (const [id, count] of Object.entries(c.answers ?? {}))
            expect(f.answeredBy(id), id).toBe(count);

        expect(digestOf(f.steps)).toBe(expected.cases[c.name]);
    });

    /** Outcomes that depend on the critical tables are searched for over seeds */
    it.each([
        ['a critical hit', 20, CRITICAL_SUCCESS_EFFECTS, 'ignore_reactions'],
        [
            'a critical miss',
            1,
            CRITICAL_FAIL_EFFECTS,
            'provoke_opportunity_attack',
        ],
    ] as const)('%s, over the whole table', async (_, d20, table, needed) => {
        const effects = new Set<number>();

        const digests: string[] = [];

        for (let seed = 1; seed <= 60; seed++) {
            const f = await fight(base, {
                name: '',
                seed,
                setup: pair(),
                play: hit('a', ['d'], 'sword', d20),
            });

            digests.push(digestOf(f.steps));

            const [first] = f.steps[0].events;

            const effect = (
                first.details?.actionDetails as {
                    criticalEffect?: { id: number };
                }
            ).criticalEffect;

            if (effect) effects.add(effect.id);
        }

        expect(digests).toEqual(expected.crit[d20]);

        const rolled = table
            .filter((e) => effects.has(e.id))
            .map((e) => e.effect.type);

        expect(rolled).toContain(needed);
    });

    /** The owner accepted this difference: a dormant maze creature has no abilities running */
    it('a dormant creature does not answer', async () => {
        const f = await fight(base, {
            name: '',
            setup: (rules) =>
                units(
                    hero(),
                    foe()
                )(rules).map((p, i) =>
                    i === 0
                        ? p
                        : {
                              ...p,
                              battleData: { ...p.battleData, dormant: true },
                          }
                ),
            play: hit('a'),
        });

        expect(f.answeredBy('d')).toBe(0);
    });
});
