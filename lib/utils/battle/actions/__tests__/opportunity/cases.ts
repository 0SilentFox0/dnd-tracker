/** The table of situations; a case is played the same way whatever produces the free strikes */
import {
    type Base,
    BOW,
    passiveFlag,
    rally,
    SWORD,
    withWolf,
    WOLF_ID,
} from '../../../attack/__tests__/counter-blow/kit';
import {
    at,
    CLUB,
    condition,
    critOf,
    data,
    GLAIVE,
    HEX,
    MAP,
    MapFight,
    marked,
    PIKE,
    place,
    type RulesSetup,
    type Seat,
    seated,
    walled,
    type Way,
} from './kit';

import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { isCounterAction } from '@/lib/utils/battle/action-types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { grappleKey } from '@/systems/d20/rules/actions/grapple/links';
import { CRITICAL_FAIL_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import { coreActionMutation } from '@/systems/d20/server/battle/core-action-mutation';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface Case {
    name: string;
    setup?: RulesSetup;
    map?: BattleMapConfig;
    seats: (rules: Ruleset) => Seat[];
    play: (f: MapFight) => Promise<unknown>;
    /** Strikes of opportunity, provoked ones included, by who struck: the same whatever produces them */
    strikes: Record<string, number>;
    /** Where the mover (`a`) ends */
    ends?: string;
    wolf?: boolean;
    seed?: number;
}

const mover = (over: Partial<Seat> = {}): Seat => ({
    id: 'a',
    hero: true,
    hp: 200,
    at: at(2, 2),
    ...over,
});

const foe = (over: Partial<Seat> = {}): Seat => ({
    id: 'd',
    enemy: true,
    hp: 200,
    at: at(2, 3),
    attacks: [CLUB],
    ...over,
});

const duel =
    (d: Partial<Seat> = {}, a: Partial<Seat> = {}) =>
    () => [mover(a), foe(d)];

const away = (f: MapFight) => f.move(at(6, 2), 'a');

const grabbed = data({
    activeEffects: [makeEffect('grab', { abilityKey: grappleKey('a') })],
});

const simple = (
    name: string,
    strikes: number,
    d: Partial<Seat> = {},
    a: Partial<Seat> = {}
): Case => ({
    name,
    seats: duel(d, a),
    play: away,
    strikes: { d: strikes },
});

const MOVES: Case[] = [
    simple('leaving the reach of one foe', 1),
    {
        name: 'leaving the reach of two foes at once',
        seats: () => [mover(), foe(), foe({ id: 'e', at: at(2, 1) })],
        play: away,
        strikes: { d: 1, e: 1 },
    },
    {
        name: 'a long path past several foes',
        seats: () => [
            mover({ at: at(0, 2), speed: 60 }),
            foe({ at: at(1, 3) }),
            foe({ id: 'e', at: at(4, 1) }),
            foe({ id: 'f', at: at(7, 3) }),
        ],
        play: (f) => f.move(at(9, 2), 'a'),
        strikes: { d: 1, e: 1, f: 1 },
    },
    {
        name: 'the reaction is spent by the first leaving',
        seats: duel(),
        play: async (f) => {
            await f.move(at(4, 2), 'a');
            await f.move(at(2, 2), 'a');
            await f.move(at(4, 2), 'a');
        },
        strikes: { d: 1 },
    },
    {
        name: 'the next round brings the reaction back',
        seats: duel({}, { speed: 60 }),
        play: async (f) => {
            await f.move(at(4, 2), 'a');
            await f.endTurn();
            await f.endTurn();
            await f.move(at(2, 2), 'a');
            await f.move(at(5, 2), 'a');
        },
        strikes: { d: 2 },
    },
    {
        name: 'a reaction refreshed by an ally',
        seats: () => [
            mover({ speed: 60 }),
            foe({ id: 'cleric', at: at(9, 7), abilities: [rally] }),
            foe(),
        ],
        play: async (f) => {
            await f.move(at(4, 2), 'a');
            await f.endTurn();
            await f.endTurn();
            await f.endTurn();
            await f.move(at(2, 2), 'a');
            await f.move(at(5, 2), 'a');
        },
        strikes: { d: 2, cleric: 0 },
    },
    simple('a spent reaction', 0, { reactionSpent: true }),
    simple('a bow only', 0, { attacks: [BOW] }),
    simple('the first melee attack of the longest reach', 1, {
        attacks: [BOW, SWORD, CLUB],
    }),
    simple('an off hand weapon alone', 0, {
        attacks: [{ ...CLUB, hand: 'off' }],
    }),
    simple('disabled melee attacks', 0, {
        change: marked('disable_melee_attacks'),
    }),
    {
        name: 'a reach weapon',
        seats: duel({ attacks: [CLUB, GLAIVE] }),
        play: async (f) => {
            await f.move(at(3, 2), 'a');
            await f.move(at(5, 2), 'a');
        },
        strikes: { d: 1 },
    },
    {
        name: 'a weapon that reaches three cells',
        seats: duel({ attacks: [PIKE] }),
        play: async (f) => {
            await f.move(at(5, 3), 'a');
            await f.move(at(6, 3), 'a');
        },
        strikes: { d: 1 },
    },
    {
        name: 'a large foe',
        seats: duel({ at: at(3, 3), size: 2 }, { speed: 60 }),
        play: async (f) => {
            await f.move(at(5, 2), 'a');
            await f.move(at(7, 3), 'a');
        },
        strikes: { d: 1 },
    },
    {
        name: 'a large mover',
        seats: duel({ at: at(2, 4) }, { size: 2 }),
        play: (f) => f.move(at(6, 2), 'a'),
        strikes: { d: 1 },
    },
    {
        name: 'a hex grid',
        map: HEX,
        seats: () => [mover(), foe(), foe({ id: 'e', at: at(1, 2) })],
        play: (f) => f.move(at(5, 2), 'a'),
        strikes: { d: 1, e: 1 },
    },
    {
        name: 'a wall closes the sight',
        map: walled(
            MAP,
            [at(2, 2), at(2, 3)],
            [at(1, 2), at(1, 3)],
            [at(3, 2), at(3, 3)]
        ),
        seats: duel(),
        play: away,
        strikes: { d: 0 },
    },
    simple('the no free attacks marker', 0, {
        change: marked('no_free_attacks'),
    }),
    simple('the no reaction marker', 0, { change: marked('no_reaction') }),
    ...['incapacitated', 'stunned', 'unconscious'].map(
        (key): Case => ({
            name: `a foe that is ${key}`,
            seats: (rules) => duel({ change: condition(rules, key, 'x') })(),
            play: away,
            strikes: { d: 0 },
        })
    ),
    {
        name: 'a foe charmed by the mover',
        seats: (rules) => duel({ change: condition(rules, 'charmed', 'a') })(),
        play: away,
        strikes: { d: 0 },
    },
    {
        name: 'a foe charmed by somebody else',
        seats: (rules) => duel({ change: condition(rules, 'charmed', 'x') })(),
        play: away,
        strikes: { d: 1 },
    },
    simple('a downed foe', 0, {
        change: (p) => ({
            ...p,
            combatStats: {
                ...p.combatStats,
                currentHp: 0,
                status: 'unconscious',
            },
        }),
    }),
    simple('a dormant creature still strikes', 1, {
        change: data({ dormant: true }),
    }),
    simple('a foe in reserve', 0, { change: data({ reserved: true }) }),
    {
        name: 'an ally does not strike',
        seats: () => [mover(), foe({ enemy: false })],
        play: away,
        strikes: { d: 0 },
    },
    {
        name: 'disengaged',
        seats: duel(),
        play: async (f) => {
            await f.run((ctx) =>
                coreActionMutation(ctx, {
                    action: 'disengage',
                    participantId: 'a',
                })
            );
            await away(f);
        },
        strikes: { d: 0 },
    },
    {
        name: 'a move inside the reach',
        seats: duel(),
        play: (f) => f.move(at(3, 2), 'a'),
        strikes: { d: 0 },
    },
    {
        name: 'the DM places the mover',
        seats: duel(),
        play: (f) => f.move(at(6, 2), 'a', true),
        strikes: { d: 0 },
    },
    {
        name: 'the mover falls and stops',
        seats: () => [
            mover({ hp: 1, at: at(0, 0) }),
            foe({ at: at(0, 2) }),
            foe({ id: 'e', at: at(4, 3) }),
        ],
        play: (f) => f.move(at(4, 4), 'a'),
        strikes: { d: 1, e: 0 },
        ends: '1,1',
    },
    {
        name: 'the mover falls to the first of two foes of one cell',
        seats: () => [mover({ hp: 1 }), foe(), foe({ id: 'e', at: at(2, 1) })],
        play: away,
        strikes: { d: 1, e: 0 },
        ends: '3,2',
    },
    simple(
        'thorns of the mover',
        1,
        { hp: 3 },
        {
            abilities: [
                passiveFlag('thorns', {
                    damage: 500,
                    damageType: 'piercing',
                    attackKinds: ['melee'],
                }),
            ],
        }
    ),
    {
        name: 'the towed one does not strike',
        seats: () => [
            mover({ speed: 60 }),
            foe({
                change: grabbed,
            }),
            foe({ id: 'e', at: at(2, 1) }),
        ],
        play: (f) => f.move(at(5, 2), 'a'),
        strikes: { d: 0, e: 1 },
    },
    {
        name: 'the mover falls with somebody in tow',
        seats: () => [
            mover({ hp: 1, speed: 60 }),
            foe({
                change: grabbed,
            }),
            foe({ id: 'e', at: at(2, 1) }),
        ],
        play: (f) => f.move(at(5, 2), 'a'),
        strikes: { d: 0, e: 1 },
    },
    {
        name: 'a summoned creature strikes',
        wolf: true,
        seats: () => [mover(), foe({ id: 'owner', at: at(9, 7) })],
        play: away,
        strikes: { [WOLF_ID]: 1 },
    },
    {
        name: 'switched off',
        setup: { off: true },
        seats: duel(),
        play: away,
        strikes: { d: 0 },
    },
    {
        name: 'not in the campaign',
        setup: { removed: true },
        seats: duel(),
        play: away,
        strikes: { d: 0 },
    },
    {
        name: 'the actions section off',
        setup: { actionsOff: true },
        seats: duel(),
        play: away,
        strikes: { d: 0 },
    },
    {
        name: 'the counter blow does not answer a strike of opportunity',
        setup: { counterBlow: true },
        seats: duel(),
        play: away,
        strikes: { d: 1, a: 0 },
    },
];

interface Provoked {
    name: string;
    strikes: number;
    d?: Partial<Seat>;
    a?: Partial<Seat>;
    setup?: RulesSetup;
    attackId?: string;
}

const PROVOKES = CRITICAL_FAIL_EFFECTS.filter(
    (e) => e.effect.type === 'provoke_opportunity_attack'
).map((e) => e.id);

/** `a` misses `d` critically with the provoking effect */
const PROVOKED: Provoked[] = [
    { name: 'a provoking miss', strikes: 1 },
    {
        name: 'provoked with a spent reaction',
        strikes: 1,
        d: { reactionSpent: true },
    },
    {
        name: 'provoked without a melee weapon',
        strikes: 0,
        d: { attacks: [BOW] },
    },
    {
        name: 'provoked by a shot',
        strikes: 0,
        a: { attacks: [BOW] },
        d: { attacks: [BOW, CLUB], at: at(6, 3) },
        attackId: 'bow',
    },
    {
        name: 'provoked by a shot with a counter shot',
        strikes: 1,
        a: { attacks: [BOW] },
        d: {
            at: at(6, 3),
            attacks: [BOW, CLUB],
            abilities: [
                passiveFlag('counterAttack', {
                    attackKinds: ['ranged'],
                    bonusPercent: 50,
                }),
            ],
        },
        attackId: 'bow',
    },
    {
        name: 'provoked with the no reaction marker',
        strikes: 0,
        d: { change: marked('no_reaction') },
    },
    {
        name: 'provoked with the no free attacks marker',
        strikes: 1,
        d: { change: marked('no_free_attacks') },
    },
    {
        name: 'provoked beyond the reach of the answering weapon',
        strikes: 1,
        d: { at: at(2, 4) },
        a: { attacks: [PIKE] },
        attackId: 'pike',
    },
    {
        name: 'provoked with the counter blow',
        strikes: 1,
        setup: { counterBlow: true },
    },
    {
        name: 'provoked without a weapon and with the counter blow',
        strikes: 0,
        setup: { counterBlow: true },
        d: { attacks: [BOW] },
    },
    { name: 'provoked while switched off', strikes: 1, setup: { off: true } },
    {
        name: 'provoked while the actions section is off',
        strikes: 1,
        setup: { actionsOff: true },
    },
    {
        name: 'provoked without the attacks of opportunity',
        strikes: 0,
        setup: { removed: true, counterBlow: false },
    },
    {
        name: 'provoked without them but with the counter blow',
        strikes: 0,
        setup: { removed: true, counterBlow: true },
    },
];

export async function fightOf(
    way: Way,
    base: Base,
    c: Case,
    seed = c.seed ?? 11
): Promise<MapFight> {
    const rules = way.rules(base, c.setup);

    let order = c.seats(rules).map((s) => seated(rules, s));

    if (c.wolf)
        order = [
            ...order,
            place(await withWolf(rules, order, 'owner'), { at: at(2, 3) }),
        ];

    const f = new MapFight(rules, order, c.map, seed);

    await c.play(f);

    return f;
}

/** The first seed whose critical miss rolls the provoking effect */
async function provoking(way: Way, base: Base, p: Provoked): Promise<Case> {
    const c: Case = {
        name: p.name,
        setup: p.setup,
        seats: duel(p.d, { attacks: [SWORD], ...p.a }),
        play: (f) =>
            f.attack({
                attackerId: 'a',
                targetIds: ['d'],
                attackId: p.attackId,
                d20Roll: 1,
            }),
        strikes: { d: p.strikes, a: 0 },
    };

    for (let seed = 1; seed <= 300; seed++) {
        const f = await fightOf(way, base, c, seed);

        const crit = critOf(f.steps[0].events[0]);

        if (crit && PROVOKES.includes(crit.id)) return { ...c, seed };
    }

    throw new Error(`no seed provokes in "${p.name}"`);
}

/** The strike of opportunity itself misses critically and provokes in turn */
async function provokingStrike(way: Way, base: Base): Promise<Case> {
    const c: Case = {
        name: 'a strike of opportunity that provokes',
        seats: duel(),
        play: away,
        strikes: { d: 1 },
    };

    for (let seed = 1; seed <= 3000; seed++) {
        const f = await fightOf(way, base, c, seed);

        const provokes = f.steps[0].events
            .map(critOf)
            .some((x) => x?.type === 'fail' && PROVOKES.includes(x.id));

        if (provokes) return { ...c, seed };
    }

    throw new Error('no seed provokes on a strike of opportunity');
}

export async function casesOf(way: Way, base: Base): Promise<Case[]> {
    const out = [...MOVES];

    for (const p of PROVOKED) out.push(await provoking(way, base, p));

    out.push(await provokingStrike(way, base));

    return out;
}

/** Strikes made outside the striker's own attack */
export const struck = (f: MapFight, id: string): number =>
    f.steps
        .flatMap((s) => s.events)
        .filter((e) => isCounterAction(e.type) && e.actorId === id).length;
