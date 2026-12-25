import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { battleCalls } from './support/battle-calls';
import {
    battleWorld,
    worldMap,
    worldParticipants,
} from './support/battle-world';

import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { PUSHER_DELTA_LIMIT_BYTES } from '@/lib/utils/battle/pipeline/limits';
import type { PusherMessage } from '@/lib/utils/battle/pipeline/pusher-messages';
import { toInputJson } from '@/lib/utils/common/json';
import type { BattleParticipant } from '@/types/battle';

// BATTLE_COST=print: also plays the hour of docs/architecture/battle.md and prints every number
const PRINT = process.env.BATTLE_COST === 'print';

const world = battleWorld('turn-cost');

const { ids } = world;

const { send, run, get } = battleCalls(world);

const sent: PusherMessage[] = [];

const depsOf = world.deps;

world.deps = (userId, over) =>
    depsOf(userId, { publish: (m) => void sent.push(...m), ...over });

type Ground = 'no map' | 'painted map with fog' | 'maze';

const HEROES = 10;

const MONSTERS = 12;

const SLEEPERS = 10;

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

/** Ten heroes and twelve goblins, ten of them asleep, every second one in the turn order */
function crowd(): BattleParticipant[] {
    const [hero, goblin] = [ParticipantSide.ALLY, ParticipantSide.ENEMY].map(
        (side) =>
            worldParticipants(ids).find((p) => p.basicInfo.side === side)!
    );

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

    // two goblins among the heroes, the sleepers far from everybody
    const monsters = Array.from({ length: MONSTERS }, (_, i) =>
        i < MONSTERS - SLEEPERS
            ? copy(goblin, `goblin-${i}`, { x: 6, y: 6 + i * 6 }, false)
            : copy(goblin, `goblin-${i}`, { x: 17, y: i }, true)
    );

    return Array.from({ length: MONSTERS }, (_, i) =>
        [heroes[i], monsters[i]].filter(Boolean)
    ).flat();
}

async function start(ground: Ground) {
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

    const battle = await world.current();

    await saveBattle(prisma, battle, {
        participants: crowd(),
        pending: [],
        events: [],
    });

    if (ground === 'maze')
        await run('maze', {
            op: 'generate',
            difficulty: 'medium',
            exit: null,
            teleportPairs: 2,
            fogPatches: 3,
        });

    sent.length = 0;
}

async function swing() {
    const { participants, scene } = await world.current();

    const me = participants[scene.turnIndex];

    const foe = participants.find(
        (p) =>
            p.basicInfo.side !== me.basicInfo.side &&
            !p.battleData.dormant &&
            Math.abs(
                (p.battleData.position?.y ?? 0) -
                    (me.battleData.position?.y ?? 0)
            ) <= 1 &&
            Math.abs(
                (p.battleData.position?.x ?? 0) -
                    (me.battleData.position?.x ?? 0)
            ) <= 1
    );

    if (!foe) return null;

    return send('attack', {
        attackerId: me.basicInfo.id,
        targetId: foe.basicInfo.id,
        attackId: 'sword',
        d20Roll: 15,
        damageRolls: [1],
    });
}

const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

/** A fixed piece of the work a request does on the CPU, to scale the time budgets */
function calibrate(): number {
    const row = {
        id: 'x'.repeat(20),
        list: Array.from({ length: 200 }, (_, i) => i),
    };

    const rows = Array.from({ length: 200 }, () => row);

    let best = Infinity;

    for (let i = 0; i < 5; i++) {
        const from = performance.now();

        JSON.parse(JSON.stringify(rows));
        best = Math.min(best, performance.now() - from);
    }

    return best;
}

async function bestOf(times: number, action: () => Promise<unknown>) {
    let best = Infinity;

    for (let i = 0; i < times; i++) {
        const from = performance.now();

        await action();
        best = Math.min(best, performance.now() - from);
    }

    return best;
}

/** Measured on 2026-12-25 on an M-series laptop, ms: the best of a few requests and of the calibration loop */
const MEASURED = { calibration: 0.65, attack: 25, nextTurn: 17 };

describe.skipIf(!isLocalDevDatabaseEnv())('a battle of 22', () => {
    beforeAll(world.setup);

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    it.each<Ground>(['no map', 'painted map with fog', 'maze'])(
        '%s: every end of turn of two rounds fits one Pusher message',
        async (ground) => {
            await start(ground);

            let largest = 0;

            for (let turn = 0; turn < 24; turn++) {
                await run('next-turn');
            }

            for (const m of sent)
                if (m.event === 'battle-delta') {
                    expect(m.payload).not.toHaveProperty('refetch');
                    largest = Math.max(largest, bytes(m.payload));
                }

            if (PRINT) console.log(`${ground}: largest ${largest} B`);

            expect(largest).toBeGreaterThan(0);
            expect(largest).toBeLessThanOrEqual(PUSHER_DELTA_LIMIT_BYTES);
        }
    );

    it('an attack and an end of a turn take no more than three times the measured time', async () => {
        await start('painted map with fog');

        const slower = Math.max(1, calibrate() / MEASURED.calibration);

        const nextTurn = await bestOf(7, () => run('next-turn'));

        let attack = Infinity;

        for (let done = 0; done < 7; ) {
            const from = performance.now();

            const answer = await swing();

            if (answer?.status === 200) {
                attack = Math.min(attack, performance.now() - from);
                done++;
            }

            await run('next-turn');
        }

        if (PRINT)
            console.log({
                calibration: calibrate(),
                attack,
                nextTurn,
            });

        expect(attack).toBeLessThan(3 * MEASURED.attack * slower);
        expect(nextTurn).toBeLessThan(3 * MEASURED.nextTurn * slower);
    });

    it.runIf(PRINT)(
        'an hour of play: 60 turns, 40 attacks, the DM and four players',
        { timeout: 300_000 },
        async () => {
            const PLAYERS = 4;

            for (const ground of [
                'no map',
                'painted map with fog',
                'maze',
            ] as const) {
                await start(ground);

                const scene = await get();

                const sceneBytes = Buffer.byteLength(scene.text);

                const sceneGzip = gzipSync(scene.text).length;

                let api = 0;

                let pusher = 0;

                let refetches = 0;

                let attacks = 0;

                let turns = 0;

                const sizes: number[] = [];

                const times: Record<string, number[]> = {
                    attack: [],
                    'next-turn': [],
                };

                const count = () => {
                    for (const m of sent) {
                        const size = bytes(m.payload);

                        const dm = m.channel.startsWith('private-battle-dm');

                        const user = m.channel.startsWith('private-user');

                        pusher += size * (dm || user ? 1 : PLAYERS + 1);

                        if (m.event !== 'battle-delta') continue;

                        sizes.push(size);

                        if ((m.payload as { refetch?: true }).refetch) {
                            refetches++;
                            api += sceneBytes * (dm ? 1 : PLAYERS);
                        }
                    }

                    sent.length = 0;
                };

                // in a maze a foe is seldom at arm's length: the hour of it has fewer attacks
                for (
                    let step = 0;
                    step < 400 && (turns < 60 || attacks < 40);
                    step++
                ) {
                    if (attacks < 40) {
                        const from = performance.now();

                        const answer = await swing();

                        if (answer?.status === 200) {
                            times.attack.push(performance.now() - from);
                            api += Buffer.byteLength(await answer.text());
                            attacks++;
                            count();
                        } else if (turns >= 60) {
                            await run('next-turn');
                            sent.length = 0;
                        }
                    }

                    if (turns < 60) {
                        const from = performance.now();

                        api += bytes(await run('next-turn'));
                        times['next-turn'].push(performance.now() - from);
                        turns++;
                        count();
                    }
                }

                const median = (list: number[]) =>
                    Math.round(
                        [...list].sort((a, b) => a - b)[list.length >> 1]
                    );

                console.log(
                    JSON.stringify({
                        ground,
                        attacks,
                        sceneBytes,
                        sceneGzip,
                        api,
                        pusher,
                        refetches,
                        messages: sizes.length,
                        over: sizes.filter((s) => s > PUSHER_DELTA_LIMIT_BYTES),
                        largest: Math.max(...sizes),
                        median: median(sizes),
                        attackMs: median(times.attack),
                        nextTurnMs: median(times['next-turn']),
                    })
                );
            }
        }
    );
});
