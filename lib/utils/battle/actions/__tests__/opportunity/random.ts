/** Seeded fights of moves and attacks mixed */
import {
    type Base,
    BOW,
    FLAIL,
    mulberry32,
    passiveFlag,
    rally,
    SWORD,
    withWolf,
    WOLF_ID,
} from '../../../attack/__tests__/counter-blow/kit';
import {
    at,
    CLUB,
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
import {
    canStand,
    cellKey,
    participantDistance,
    searchPaths,
} from '@/lib/utils/battle/grid';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { remainingMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { grappleKey } from '@/systems/d20/rules/actions/grapple/links';
import { CRITICAL_FAIL_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import { coreActionMutation } from '@/systems/d20/server/battle/core-action-mutation';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const ROUNDS = 4;

const PROVOKES = CRITICAL_FAIL_EFFECTS.filter(
    (e) => e.effect.type === 'provoke_opportunity_attack'
).map((e) => e.id);

const WALLS: [GridPoint, GridPoint][] = [
    [at(3, 2), at(3, 3)],
    [at(4, 2), at(4, 3)],
    [at(5, 4), at(6, 4)],
    [at(5, 5), at(6, 5)],
];

const pick = <T>(random: () => number, list: readonly T[]): T =>
    list[Math.floor(random() * list.length)];

const standing = (p: BattleParticipant) => p.combatStats.status === 'active';

function seats(random: () => number): Seat[] {
    return ['a', 'b', 'd', 'e'].map((id, i) => {
        const chance = (odds: number) => random() < odds;

        const attacks = chance(0.12)
            ? [BOW]
            : [pick(random, [SWORD, CLUB, GLAIVE, PIKE]), FLAIL, BOW];

        const abilities = [
            chance(0.12) && passiveFlag('noRetaliation'),
            chance(0.12) && passiveFlag('extraRetaliations', { count: 1 }),
            chance(0.08) && rally,
            chance(0.08) &&
                passiveFlag('thorns', {
                    damage: 3,
                    damageType: 'piercing',
                    attackKinds: ['melee'],
                }),
        ].filter((x) => !!x);

        const marker = chance(0.08) ? 'no_free_attacks' : null;

        return {
            id,
            hero: i < 2,
            enemy: i >= 2,
            hp: chance(0.45)
                ? 4 + Math.floor(random() * 14)
                : 60 + Math.floor(random() * 80),
            at: at(2 + i, i < 2 ? 3 : 4),
            size: chance(0.1) ? 2 : undefined,
            reactionSpent: chance(0.1),
            attacks,
            abilities,
            change: marker ? marked(marker) : undefined,
        };
    });
}

function freeCells(f: MapFight, p: BattleParticipant): GridPoint[] {
    const map = f.ctx.meta.map as BattleMapConfig;

    const { cost } = searchPaths(
        map,
        f.ctx.participants,
        p,
        remainingMovement(p, f.ctx.meta.rules),
        { rules: f.ctx.meta.rules }
    );

    const here = p.battleData.position as GridPoint;

    const cells: GridPoint[] = [];

    for (let x = 0; x < map.cols; x++)
        for (let y = 0; y < map.rows; y++) {
            const to = at(x, y);

            if (
                cellKey(to) !== cellKey(here) &&
                cost.has(cellKey(to)) &&
                canStand(map, f.ctx.participants, p, to)
            )
                cells.push(to);
        }

    return cells;
}

export interface Seen {
    opportunity: number;
    provoked: number;
    stopped: number;
    moves: number;
    attacks: number;
    disengaged: number;
    towed: number;
    hex: number;
    walls: number;
    summonStrikes: number;
    refused: number;
}

export const nothingSeen = (): Seen => ({
    opportunity: 0,
    provoked: 0,
    stopped: 0,
    moves: 0,
    attacks: 0,
    disengaged: 0,
    towed: 0,
    hex: 0,
    walls: 0,
    summonStrikes: 0,
    refused: 0,
});

/** A refused action is part of the game: both ways must refuse the same ones */
async function attempt(seen: Seen, act: () => Promise<unknown>) {
    try {
        await act();

        return true;
    } catch (e) {
        if ((e as Error).name !== 'BattleRuleError') throw e;

        seen.refused++;

        return false;
    }
}

const foesOf = (f: MapFight, actor: BattleParticipant) =>
    f.ctx.participants.filter(
        (p) => p.basicInfo.side !== actor.basicInfo.side && standing(p)
    );

const gap = (f: MapFight, a: BattleParticipant, b: BattleParticipant) =>
    participantDistance(a, b, gridOf(f.ctx.meta.map as BattleMapConfig));

const reachOf = (a: BattleAttack) =>
    a.reachCells ?? (a.properties === 'reach' ? 2 : 1);

async function move(f: MapFight, random: () => number, seen: Seen) {
    const actor = f.current;

    const cells = freeCells(f, actor);

    if (!cells.length) return;

    const near = cells.filter((c) =>
        foesOf(f, actor).some(
            (e) =>
                gap(
                    f,
                    {
                        ...actor,
                        battleData: { ...actor.battleData, position: c },
                    },
                    e
                ) <= 1
        )
    );

    // mostly into or out of somebody's reach
    const to = pick(random, near.length && random() < 0.6 ? near : cells);

    const from = f.steps.length;

    if (!(await attempt(seen, () => f.move(to)))) return;

    seen.moves++;

    const after = f.get(actor.basicInfo.id);

    const events = f.steps[from].events;

    const strikes = events.filter((e) => isCounterAction(e.type));

    seen.opportunity += strikes.length;
    seen.summonStrikes += strikes.filter((e) => e.actorId === WOLF_ID).length;

    const position = after.battleData.position as GridPoint;

    if (strikes.length && cellKey(position) !== cellKey(to)) seen.stopped++;
}

async function attack(f: MapFight, random: () => number, seen: Seen) {
    const actor = f.current;

    const foes = foesOf(f, actor);

    if (!foes.length) return;

    f.refreshAction(actor.basicInfo.id);

    // a weapon that reaches somebody: a blade next to the foe, else the bow
    const melee = actor.battleData.attacks.flatMap((w) =>
        w.type === 'melee'
            ? foes
                  .filter((e) => gap(f, actor, e) <= reachOf(w))
                  .map((e) => [w, e] as const)
            : []
    );

    const ranged = actor.battleData.attacks.flatMap((w) =>
        w.type === 'ranged' ? foes.map((e) => [w, e] as const) : []
    );

    const options = melee.length ? melee : ranged;

    if (!options.length) return;

    const [chosen, foe] = pick(random, options);

    const target = foe.basicInfo.id;

    const fumble = random() < 0.5;

    const op = {
        attackerId: actor.basicInfo.id,
        targetIds: [target],
        attackId: chosen.id,
    };

    const from = f.steps.length;

    const made = await attempt(seen, () =>
        fumble ? f.attack({ ...op, d20Roll: 1 }) : f.serverAttack(op)
    );

    if (!made) return;

    seen.attacks++;

    const [first, ...rest] = f.steps[from].events;

    const crit = critOf(first);

    if (
        crit?.type === 'fail' &&
        PROVOKES.includes(crit.id) &&
        rest.some((e) => e.actorId === target)
    )
        seen.provoked++;
}

export async function playRandom(
    way: Way,
    base: Base,
    seed: number,
    seen: Seen
): Promise<MapFight> {
    const random = mulberry32(seed * 7919);

    const setup: RulesSetup = {
        counterBlow: base === 'homm' || random() < 0.25,
    };

    const rules = way.rules(base, setup);

    const shape = seed % 5 === 0 ? HEX : MAP;

    const map = seed % 3 === 0 ? walled(shape, ...WALLS) : shape;

    seen.hex += shape === HEX ? 1 : 0;
    seen.walls += map.walls ? 1 : 0;

    const table = seats(random);

    let order = table.map((s) => seated(rules, s));

    if (seed % 7 === 0) {
        seen.towed++;
        order[2] = data({
            activeEffects: [
                ...order[2].battleData.activeEffects,
                makeEffect('grab', { abilityKey: grappleKey('a') }),
            ],
        })(order[2]);
        order[2] = place(order[2], { at: at(2, 4) });
    }

    if (seed % 4 === 0)
        order = [
            ...order,
            place(await withWolf(rules, order, 'd'), { at: at(6, 3) }),
        ];

    const f = new MapFight(rules, order, map, seed);

    for (let turn = 0; turn < 30; turn++) {
        if (f.ctx.scene.round > ROUNDS || f.ctx.scene.status !== 'active')
            break;

        for (let n = 2 + Math.floor(random() * 3); n > 0; n--) {
            if (!standing(f.current) || f.ctx.scene.status !== 'active') break;

            const roll = random();

            if (roll < 0.45) await move(f, random, seen);
            else if (roll < 0.94) await attack(f, random, seen);
            else if (
                await attempt(seen, () =>
                    f.run((ctx) =>
                        coreActionMutation(ctx, {
                            action: 'disengage',
                            participantId: f.current.basicInfo.id,
                        })
                    )
                )
            )
                seen.disengaged++;
        }

        if (f.ctx.scene.status !== 'active') break;

        await f.endTurn();
    }

    return f;
}
