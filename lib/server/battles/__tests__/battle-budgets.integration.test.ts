import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { battleCalls } from './support/battle-calls';
import { battleWorld } from './support/battle-world';

import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { clearSnapshotCache } from '@/lib/utils/battle/store/snapshot-cache';
import type { BattleScene } from '@/types/api';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

const world = battleWorld('budgets');

const { ids } = world;

const { run, attack, spell, misses, get, holdLock } = battleCalls(world);

const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

// a counter that hears nothing must fail, not fit every limit
function expectStatements(queries: string[], limit: number) {
    expect(queries.length, 'no statements counted').toBeGreaterThan(0);
    expect(queries.length, queries.join('\n')).toBeLessThanOrEqual(limit);
}

describe.skipIf(!isLocalDevDatabaseEnv())('battle server budgets', () => {
    beforeAll(world.setup);
    beforeEach(world.restart);

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    describe('statements sent to the database, BEGIN and COMMIT included', () => {
        const paint = () =>
            run('map-terrain', {
                cells: ['30:2'],
                terrain: { kind: 'difficult', difficult: true },
            });

        // measured on 2026-12-23 (S3-3, S3-8, S3-9) with 11 fighters, a painted map and fog; the limit is one more
        it.each<[string, number, () => Promise<unknown>]>([
            ['attack', 17, attack],
            ['spell', 19, () => spell()],
            ['spell preview', 10, () => spell({ preview: true })],
            ['next turn', 14, () => run('next-turn')],
            ['terrain paint', 14, paint],
            ['complete', 16, () => run('complete', { result: 'victory' })],
        ])('%s: %i', async (_name, measured, action) => {
            await get();

            const { queries } = await countQueries(action);

            expectStatements(queries, measured + 1);
        });

        it.each<[string, number, () => string, boolean]>([
            ['a player', 9, () => ids.player, false],
            ['the DM', 8, () => ids.dm, false],
            ['a player on a cold instance', 10, () => ids.player, true],
        ])('full scene for %s: %i', async (_name, measured, userId, cold) => {
            await misses(3);
            await get(userId());

            if (cold) clearSnapshotCache();

            const { queries, value } = await countQueries(() => get(userId()));

            expect(value.status).toBe(200);
            expectStatements(queries, measured + 1);
            expect(queries.join('\n')).not.toMatch(/BEGIN|FOR (NO KEY )?UPDATE/);
        });

        it('an unchanged scene: 3', async () => {
            const { etag } = await get();

            const { queries, value } = await countQueries(() =>
                get(ids.player, etag)
            );

            expect(value.status).toBe(304);
            expectStatements(queries, 3);
        });
    });

    // measured on 2026-12-23: 1551, 1340 and 999 bytes; the preview was 99 975 with the scene in it
    it('answers stay small', async () => {
        expect(bytes(await attack())).toBeLessThan(2_500);
        await world.restart();
        expect(bytes(await spell())).toBeLessThan(2_500);
        await world.restart();

        const preview = await spell({ preview: true });

        expect(Object.keys(preview).sort()).toEqual(['battleAction', 'preview']);
        expect(bytes(preview)).toBeLessThan(2_500);
    });

    describe('while a mutation holds the campaign lock', () => {
        it('full scenes are read and rows of the campaign are added without waiting for it', async () => {
            const { finish } = await holdLock();

            const reads = await Promise.all(
                Array.from({ length: 6 }, () => get())
            );

            expect(reads.map((r) => r.status)).toEqual(Array(6).fill(200));

            await prisma.campaignTrack.create({
                data: {
                    campaignId: ids.campaign,
                    title: 'Added during the turn',
                    kind: 'music',
                    url: 'x',
                },
            });

            expect(await finish()).toBe(200);
        });

        it('another campaign write still waits', async () => {
            const { finish } = await holdLock();

            let done = false;

            const second = run('next-turn').then(() => {
                done = true;
            });

            for (let i = 0; i < 3; i++) await get();

            expect(done).toBe(false);
            expect(await finish()).toBe(200);
            await second;
        });
    });

    it('a write that lands in the middle of a read: the answer is one state, the new one', async () => {
        const { loadBattle } = world.deps(ids.player);

        let writes = 1;

        const { text, etag } = await get(ids.player, null, {
            loadBattle: async (args) => {
                const loaded = await loadBattle(args);

                if (writes-- > 0) await attack();

                return loaded;
            },
        });

        const scene = JSON.parse(text) as BattleScene;

        const { scene: stored, participants } = await world.current();

        expect(etag).toContain(`b2-${stored.version}-`);
        expect(scene.version).toBe(stored.version);
        expect(scene.battleLog.map((e) => e.actionIndex)).toEqual([
            stored.eventSeq,
        ]);
        expect(
            participants.find((p) => p.basicInfo.id === 'goblin-0')?.combatStats
                .currentHp
        ).toBeLessThan(400);
    });
});
