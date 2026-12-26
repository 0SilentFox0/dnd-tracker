import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld, worldTerrain } from './support/battle-world';

import {
    BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE as COMPLETED,
    BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING as RUNNING,
    BattleStatus,
} from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { loadAllEvents } from '@/lib/utils/battle/store/history';
import { canRollbackEntry } from '@/lib/utils/battle/view/log/rollback';

const world = battleWorld('history');

const { ids } = world;

const { run, send, attack, misses } = battleCalls(world);

const rows = () =>
    prisma.$queryRaw<{ seq: number; terrain: boolean }[]>`
        SELECT seq, state #> '{scene,terrain}' IS NOT NULL AS terrain
        FROM battle_snapshots WHERE "battleId" = ${ids.battle} ORDER BY seq`;

const goblinHp = async () =>
    (await world.current()).participants.find(
        (p) => p.basicInfo.id === 'goblin-0'
    )?.combatStats.currentHp;

const terrain = async () => (await world.current()).meta.map?.terrain;

const rollback = (actionIndex: number) => run('rollback', { actionIndex });

const paint = (cell: string) =>
    run('map-terrain', {
        cells: [cell],
        terrain: { kind: 'difficult', difficult: true },
    });

describe.skipIf(!isLocalDevDatabaseEnv())('battle history', () => {
    beforeAll(world.setup);
    beforeEach(world.restart);

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    describe('depth', () => {
        /** Log lines on which the DM sees the rollback button, oldest first */
        const offered = async () => {
            const { status } = (await world.current()).scene;

            const battleLog = await loadAllEvents(prisma, ids.battle);

            return battleLog
                .filter((e) => canRollbackEntry({ status, battleLog }, e))
                .map((e) => e.actionIndex);
        };

        it('a running battle: the oldest kept state can be returned to, older ones are neither kept nor offered', async () => {
            await attack();

            const hurt = await goblinHp();

            await run('next-turn');
            await misses(RUNNING + 4);

            const kept = await rows();

            expect(kept).toHaveLength(RUNNING);
            expect((await offered())[0]).toBeGreaterThanOrEqual(kept[0].seq);

            const tooOld = await send('rollback', { actionIndex: 1 });

            expect(tooOld.status).toBe(422);
            expect(await rows()).toHaveLength(RUNNING);

            const { scene: before } = await world.current();

            await misses(1);
            await rollback((await rows()).at(-1)?.seq ?? 0);
            expect((await world.current()).scene).toMatchObject({
                turnIndex: before.turnIndex,
                round: before.round,
            });
            expect(await rows()).toHaveLength(RUNNING - 1);

            await misses(2);
            expect(await rows()).toHaveLength(RUNNING);

            await rollback((await rows())[0].seq);
            expect(await rows()).toEqual([]);
            expect(await goblinHp()).toBe(hurt);
        }, 60_000);

        it('completing leaves fewer states, a rollback reopens the battle and the history grows again', async () => {
            await misses(COMPLETED + 5);
            expect(await rows()).toHaveLength(COMPLETED + 5);

            await run('complete', { result: 'victory' });

            const kept = await rows();

            expect(kept).toHaveLength(COMPLETED);
            expect((await offered())[0]).toBeGreaterThanOrEqual(kept[0].seq);

            await rollback(kept.at(-1)?.seq ?? 0);

            const { scene } = await world.current();

            expect(scene.status).toBe(BattleStatus.ACTIVE);
            expect(scene.completedAt).toBeNull();

            await misses(3);
            expect(await rows()).toHaveLength(COMPLETED + 2);
        }, 60_000);
    });

    describe('terrain', () => {
        const painted = (...cells: string[]) => ({
            ...worldTerrain(),
            ...Object.fromEntries(
                cells.map((cell) => [
                    cell,
                    expect.objectContaining({ kind: 'difficult' }),
                ])
            ),
        });

        it('is stored only where it changed, and every rollback returns what was there', async () => {
            await misses(1);
            await paint('30:2');
            await misses(2);
            await paint('31:2');
            await paint('32:2');
            await misses(1);

            const history = await rows();

            expect(history.map((r) => r.terrain)).toEqual([
                true,
                false,
                true,
                false,
            ]);
            expect(await terrain()).toEqual(painted('30:2', '31:2', '32:2'));

            await rollback(history[3].seq);
            expect(await terrain()).toEqual(painted('30:2', '31:2', '32:2'));

            await rollback(history[1].seq);
            expect(await terrain()).toEqual(painted('30:2'));

            await rollback(history[0].seq);
            expect(await terrain()).toEqual(worldTerrain());
        });

        it('rows written with the terrain in each of them are still read', async () => {
            await misses(3);

            const history = await rows();

            const old = { '1:1': { kind: 'barrier' } };

            await prisma.$executeRaw`
                UPDATE battle_snapshots
                SET state = jsonb_set(state, '{scene,terrain}', ${JSON.stringify(old)}::jsonb)
                WHERE "battleId" = ${ids.battle} AND seq <= ${history[1].seq}`;

            await rollback(history[2].seq);
            expect(await terrain()).toEqual(worldTerrain());

            await rollback(history[1].seq);
            expect(await terrain()).toEqual(old);
        });
    });
});
