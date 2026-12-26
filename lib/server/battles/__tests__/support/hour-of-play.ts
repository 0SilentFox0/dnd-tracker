import { gzipSync } from 'node:zlib';

import type { BattleCalls } from './battle-calls';
import type { BattleWorld } from './battle-world';
import { worldMap } from './battle-world';
import type { countQueries } from './query-counter';

import { prisma } from '@/lib/db';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/reach/adjacency';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { PUSHER_DELTA_LIMIT_BYTES } from '@/lib/utils/battle/pipeline/limits';
import type { PusherMessage } from '@/lib/utils/battle/pipeline/pusher-messages';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleParticipant } from '@/types/battle';

export type Ground = 'no map' | 'painted map with fog' | 'maze';

export const HEROES = 10;

export const MONSTERS = 12;

export const SLEEPERS = 10;

export const TURNS = 60;

const ATTACKS = 40;

const PLAYERS = 4;

const timedEffects = (id: string) =>
    Array.from({ length: 5 }, (_, i) => ({
        id: `${id}-effect-${i}`,
        name: `Effect ${i}`,
        type: 'buff' as const,
        duration: 30,
        appliedAt: { round: 1, timestamp: new Date() },
        description: 'x'.repeat(150),
        effects: [{ type: 'ac_bonus', value: 1 }],
    }));

/** Ten heroes and twelve monsters, ten of them asleep, every second one in the turn order */
export function crowdOf(
    hero: BattleParticipant,
    monster: BattleParticipant
): BattleParticipant[] {
    const copy = (
        of: BattleParticipant,
        id: string,
        at: { x: number; y: number },
        dormant: boolean
    ): BattleParticipant => ({
        ...of,
        basicInfo: { ...of.basicInfo, id, name: id, sourceId: `${id}-source` },
        combatStats: { ...of.combatStats, maxHp: 4000, currentHp: 4000 },
        battleData: {
            ...of.battleData,
            position: at,
            ...(dormant
                ? { dormant: true }
                : // what makes an end of turn heavy: effects that count down, a reset at the next start
                  {
                      activeEffects: timedEffects(id),
                      legendary: { actions: 3, actionsLeft: 1, resistLeft: 0 },
                      attacksLeft: 0,
                  }),
        },
    });

    const heroes = Array.from({ length: HEROES }, (_, i) =>
        copy(hero, `hero-${i}`, { x: 5, y: 5 + i }, false)
    );

    // two monsters among the heroes, the sleepers far from everybody
    const monsters = Array.from({ length: MONSTERS }, (_, i) =>
        i < MONSTERS - SLEEPERS
            ? copy(monster, `goblin-${i}`, { x: 6, y: 6 + i * 6 }, false)
            : copy(monster, `goblin-${i}`, { x: 17, y: i }, true)
    );

    return Array.from({ length: MONSTERS }, (_, i) =>
        [heroes[i], monsters[i]].filter(Boolean)
    ).flat();
}

export async function startGround(
    world: BattleWorld,
    calls: BattleCalls,
    ground: Ground,
    crowd: BattleParticipant[]
) {
    const { ids } = world;

    await world.restart();

    if (ground === 'no map') {
        await prisma.battleMapState.deleteMany({
            where: { battleId: ids.battle },
        });
        await prisma.battleScene.update({
            where: { id: ids.battle },
            data: { map: toInputJson(null) },
        });
    }

    if (ground === 'maze')
        await prisma.battleScene.update({
            where: { id: ids.battle },
            data: {
                map: toInputJson({
                    ...worldMap(),
                    cols: 20,
                    rows: 20,
                    blocked: [],
                    terrain: {},
                    maze: emptyMaze(),
                }),
            },
        });

    await saveBattle(prisma, await world.current(), {
        participants: crowd,
        pending: [],
        events: [],
    });

    if (ground === 'maze') {
        await calls.run('maze', {
            op: 'generate',
            difficulty: 'medium',
            exit: null,
            teleportPairs: 2,
            fogPatches: 3,
        });

        // past the first step: until then heroes stand only in the start zone
        await prisma.$executeRaw`
            UPDATE battle_scenes SET map = jsonb_set(map, '{maze,moved}', 'true')
            WHERE id = ${ids.battle}`;
    }
}

const distance = (a: BattleParticipant, b: BattleParticipant) =>
    Math.max(
        Math.abs(
            (a.battleData.position?.x ?? 0) - (b.battleData.position?.x ?? 0)
        ),
        Math.abs(
            (a.battleData.position?.y ?? 0) - (b.battleData.position?.y ?? 0)
        )
    );

async function turnOf(world: BattleWorld) {
    const { participants, scene, meta } = await world.current();

    const me = participants[scene.turnIndex];

    const foes = participants
        .filter(
            (p) =>
                p.basicInfo.side !== me.basicInfo.side && !p.battleData.dormant
        )
        .sort((a, b) => distance(me, a) - distance(me, b));

    return { me, foes, participants, map: meta.map };
}

const movedTo = (p: BattleParticipant, position: { x: number; y: number }) => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const STEPS = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
];

export const bytesOf = (value: unknown) =>
    Buffer.byteLength(JSON.stringify(value));

export interface HourActions {
    attack: (actor: BattleParticipant, foe: BattleParticipant) => object;
    /** An area spell of this actor on the foes it reaches; `null`: the actor has none */
    area: (
        actor: BattleParticipant,
        foes: BattleParticipant[]
    ) => object | null;
}

export interface Hour {
    attacks: number;
    moves: number;
    areas: number;
    turns: number;
    unchangedReads: number;
    /** Sent by the database to all the requests of the hour, first loads left out */
    database: number;
    /** Answers to the one who acts */
    api: number;
    /** As delivered: the public channel to the DM and four players */
    pusher: number;
    refetches: number;
    over: number[];
    largest: number;
    median: number;
    sceneBytes: number;
    sceneGzip: number;
    attackMs: number;
    nextTurnMs: number;
}

/**
 * The hour of docs/architecture/battle.md: 60 turns, in each the actor is put next to a foe and either attacks
 * (40 times) or casts an area spell, and one reader asks for an unchanged scene.
 */
export async function playHour(args: {
    world: BattleWorld;
    calls: BattleCalls;
    ground: Ground;
    actions: HourActions;
    count: typeof countQueries;
    sent: PusherMessage[];
}): Promise<Hour> {
    const { world, calls, ground, actions, count, sent } = args;

    const first = await calls.get();

    const sceneBytes = Buffer.byteLength(first.text);

    const sizes: number[] = [];

    const times = { attack: [] as number[], turn: [] as number[] };

    const hour = {
        attacks: 0,
        moves: 0,
        areas: 0,
        turns: 0,
        unchangedReads: 0,
        database: 0,
        api: 0,
        pusher: 0,
        refetches: 0,
    };

    sent.length = 0;

    const deliver = () => {
        for (const m of sent) {
            const size = bytesOf(m.payload);

            const dm = m.channel.startsWith('private-battle-dm');

            const user = m.channel.startsWith('private-user');

            hour.pusher += size * (dm || user ? 1 : PLAYERS + 1);

            if (m.event !== 'battle-delta') continue;

            sizes.push(size);

            if ((m.payload as { refetch?: true }).refetch) {
                hour.refetches++;
                hour.api += sceneBytes * (dm ? 1 : PLAYERS);
            }
        }

        sent.length = 0;
    };

    /** `false`: the action was refused, nothing of it counts */
    async function request(...send: Parameters<BattleCalls['send']>) {
        const { value, bytes, ms } = await count(async () => {
            const res = await calls.send(...send);

            return { status: res.status, text: await res.text() };
        });

        if (value.status !== 200) {
            sent.length = 0;

            return false;
        }

        hour.database += bytes;
        hour.api += Buffer.byteLength(value.text);
        deliver();

        return { ms };
    }

    /** Back where they stood, outside the count: else the foes are soon walled in by those before */
    async function goHome(id: string, home: BattleParticipant['battleData']) {
        const battle = await world.current();

        await saveBattle(prisma, battle, {
            participants: battle.participants.map((p) =>
                p.basicInfo.id === id
                    ? {
                          ...p,
                          battleData: {
                              ...p.battleData,
                              position: home.position,
                          },
                      }
                    : p
            ),
            pending: battle.pending,
            events: [],
        });
    }

    async function moveNextToFoe() {
        const { me, foes, participants, map } = await turnOf(world);

        for (const foe of foes) {
            const at = foe.battleData.position!;

            for (const [dx, dy] of STEPS) {
                const to = { x: at.x + dx, y: at.y + dy };

                const taken = participants.some(
                    (p) =>
                        p.battleData.position?.x === to.x &&
                        p.battleData.position.y === to.y
                );

                // a wall between them would leave the attack out of reach
                if (
                    taken ||
                    to.x < 0 ||
                    to.y < 0 ||
                    !isAdjacentOnMap(map, movedTo(me, to), foe)
                )
                    continue;

                const moved = await request('move', {
                    participantId: me.basicInfo.id,
                    to,
                    free: true,
                });

                if (moved) {
                    hour.moves++;

                    return;
                }
            }
        }
    }

    for (; hour.turns < TURNS; hour.turns++) {
        const before = (await turnOf(world)).me;

        if (ground !== 'no map') await moveNextToFoe();

        const { me, foes } = await turnOf(world);

        // two turns of three attack, the third casts
        const casts = hour.turns % 3 === 2 || hour.attacks >= ATTACKS;

        const area = casts ? actions.area(me, foes) : null;

        if (area && (await request('spell', area))) hour.areas++;
        else if (hour.attacks < ATTACKS && foes[0]) {
            const done = await request('attack', actions.attack(me, foes[0]));

            if (done) {
                hour.attacks++;
                times.attack.push(done.ms);
            }
        }

        if (ground !== 'no map')
            await goHome(before.basicInfo.id, before.battleData);

        const read = await calls.get();

        const unchanged = await count(() =>
            calls.get(undefined, read.etag)
        );

        if (unchanged.value.status === 304) hour.unchangedReads++;

        hour.database += unchanged.bytes;
        hour.api += Buffer.byteLength(unchanged.value.text);

        const ended = await request('next-turn');

        if (!ended) throw new Error('the turn did not end');

        times.turn.push(ended.ms);
    }

    const median = (list: number[]) =>
        Math.round([...list].sort((a, b) => a - b)[list.length >> 1] ?? 0);

    return {
        ...hour,
        over: sizes.filter((s) => s > PUSHER_DELTA_LIMIT_BYTES),
        largest: Math.max(...sizes),
        median: median(sizes),
        sceneBytes,
        sceneGzip: gzipSync(first.text).length,
        attackMs: median(times.attack),
        nextTurnMs: median(times.turn),
    };
}

