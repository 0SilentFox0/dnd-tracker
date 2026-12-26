import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld, worldParticipants } from './support/battle-world';
import {
    bytesOf,
    crowdOf,
    type Ground,
    startGround,
} from './support/hour-of-play';

import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { PUSHER_DELTA_LIMIT_BYTES } from '@/lib/utils/battle/pipeline/limits';
import type { PusherMessage } from '@/lib/utils/battle/pipeline/pusher-messages';

// BATTLE_COST=print: prints every number
const PRINT = process.env.BATTLE_COST === 'print';

const world = battleWorld('turn-cost');

const { ids } = world;

const calls = battleCalls(world);

const { send, run } = calls;

const sent: PusherMessage[] = [];

const depsOf = world.deps;

world.deps = (userId, over) =>
    depsOf(userId, { publish: (m) => void sent.push(...m), ...over });

const crowd = () => {
    const [hero, goblin] = [ParticipantSide.ALLY, ParticipantSide.ENEMY].map(
        (side) =>
            worldParticipants(ids).find((p) => p.basicInfo.side === side)!
    );

    return crowdOf(hero, goblin);
};

async function start(ground: Ground) {
    await startGround(world, calls, ground, crowd());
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
                    largest = Math.max(largest, bytesOf(m.payload));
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
});
