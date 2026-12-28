import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld, worldParticipants } from './support/battle-world';
import {
    crowdOf,
    type Ground,
    type HourActions,
    playHour,
    startGround,
    TURNS,
} from './support/hour-of-play';

import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { PusherMessage } from '@/lib/utils/battle/pipeline/pusher-messages';
import { mulberry32 } from '@/lib/utils/common/rng';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

const PRINT = process.env.BATTLE_COST === 'print';

const world = battleWorld('hour');

const { ids } = world;

const sent: PusherMessage[] = [];

const depsOf = world.deps;

// the maze and the server's own dice are the same in every run, so the counts are too
let rng = mulberry32(1);

world.deps = (userId, over) =>
    depsOf(userId, {
        publish: (m) => void sent.push(...m),
        rng: () => rng(),
        ...over,
    });

const calls = battleCalls(world);

const blast = `${ids.campaign}-blast`;

const crowd = () => {
    const [hero, goblin] = [ParticipantSide.ALLY, ParticipantSide.ENEMY].map(
        (side) =>
            worldParticipants(ids, [ids.spell, blast]).find(
                (p) => p.basicInfo.side === side
            )!
    );

    return crowdOf(hero, goblin);
};

const actions: HourActions = {
    attack: (actor, foe) => ({
        attackerId: actor.basicInfo.id,
        targetId: foe.basicInfo.id,
        attackId: 'sword',
        d20Roll: 15,
        damageRolls: [1],
    }),
    area: (actor, foes) => ({
        casterId: actor.basicInfo.id,
        spellId: blast,
        targetCell: foes[0].battleData.position,
        targetIds: [foes[0].basicInfo.id],
        diceRolls: [4],
    }),
};

describe.skipIf(!isLocalDevDatabaseEnv())('an hour of play, 5e', () => {
    beforeAll(async () => {
        await world.setup();
        await prisma.spell.create({
            data: {
                id: blast,
                campaignId: ids.campaign,
                name: 'Burst of flame',
                type: 'aoe',
                damageType: 'damage',
                level: 0,
                dice: 1,
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 10,
                    side: 'all',
                    maxTargets: 4,
                    range: 120,
                },
                resolution: { kind: 'auto' },
                spellEffects: [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'fire',
                    },
                ],
            },
        });
    });

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    // measured on 2026-12-26, bytes: see docs/architecture/battle.md; the limits are about a fifth more
    it.each<[Ground, { database: number; api: number; pusher: number }]>([
        ['painted map with fog', { database: 6.6e6, api: 470e3, pusher: 2.4e6 }],
        ['maze', { database: 6.6e6, api: 470e3, pusher: 2.4e6 }],
    ])(
        '%s: what the database, the answers and Pusher send',
        { timeout: 300_000 },
        async (ground, limit) => {
            rng = mulberry32(1);

            await startGround(world, calls, ground, crowd());

            const hour = await playHour({
                world,
                calls,
                ground,
                actions,
                count: countQueries,
                sent,
            });

            if (PRINT) console.log(ground, JSON.stringify(hour));

            expect(hour.turns).toBe(TURNS);
            expect(hour.moves).toBeGreaterThanOrEqual(50);
            expect(hour.attacks).toBeGreaterThanOrEqual(35);
            expect(hour.areas).toBeGreaterThanOrEqual(15);
            expect(hour.unchangedReads).toBe(TURNS);
            expect(hour.refetches).toBe(0);
            expect(hour.over).toEqual([]);
            expect(hour.database).toBeLessThan(limit.database);
            expect(hour.api).toBeLessThan(limit.api);
            expect(hour.pusher).toBeLessThan(limit.pusher);
        }
    );
});
