import { describe, expect, it, vi } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { diffParticipants } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import {
    momentumOf,
    sceneOf,
} from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import type { BattleMapConfig, MazeConfig } from '@/types/battle/grid';

const ctx = context({
    scene: { ...context().scene, eventSeq: 6, status: 'completed' },
});

const s = [
    splitParticipant(hero, { orderIndex: 0, isPending: false }),
    splitParticipant(goblin, { orderIndex: 1, isPending: false }),
];

const snapshot = {
    seq: 4,
    state: buildSnapshotState(
        { ...ctx.scene, status: 'active', turnIndex: 1, eventSeq: 3 },
        s,
        diffParticipants(s, s)
    ),
};

describe('rollback mutation', () => {
    it('відкат на подію в середині багатоподійної дії — до знімка першої події цієї дії', async () => {
        const load = vi.fn(async () => [snapshot]);

        const out = await createRollbackMutation(
            load,
            vi.fn(async () => true)
        )(ctx, { actionIndex: 5 });

        expect(load).toHaveBeenCalledWith('b1', 5);
        expect(out.history).toEqual({ cancelFromSeq: 4 });
        expect(out.scene).toMatchObject({
            status: 'active',
            turnIndex: 1,
            completedAt: null,
        });
        expect(out.participants.map((p) => p.basicInfo.id)).toEqual([
            'hero',
            'gob',
        ]);
    });

    it('відкат повертає місцевість зі знімка: барʼєр, поставлений пізніше, зникає', async () => {
        const map = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const withBarrier = {
            ...map,
            terrain: { '1:1': { kind: 'barrier' as const, untilRound: 2 } },
        };

        const mapped = { ...ctx, meta: { ...ctx.meta, map: withBarrier } };

        const before = {
            seq: 4,
            state: buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s),
                map
            ),
        };

        const out = await createRollbackMutation(
            vi.fn(async () => [before]),
            vi.fn(async () => true)
        )(mapped, { actionIndex: 4 });

        expect(out.scene?.map).toEqual(map);

        const same = {
            seq: 4,
            state: buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s),
                withBarrier
            ),
        };

        const kept = await createRollbackMutation(
            vi.fn(async () => [same]),
            vi.fn(async () => true)
        )(mapped, { actionIndex: 4 });

        expect(kept.scene?.map?.terrain).toEqual(withBarrier.terrain);
    });

    it('a snapshot without terrain takes it from the next one that has it', async () => {
        const map = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const cell = (kind: 'barrier' | 'difficult') => ({
            '1:1': { kind, untilRound: 2 },
        });

        const row = (seq: number, terrain?: ReturnType<typeof cell>) => ({
            seq,
            state: buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s),
                { ...map, terrain },
                { terrainUnchanged: !terrain }
            ),
        });

        const rollback = async (rows: ReturnType<typeof row>[]) =>
            (
                await createRollbackMutation(
                    vi.fn(async () => rows),
                    vi.fn(async () => true)
                )(
                    {
                        ...ctx,
                        meta: {
                            ...ctx.meta,
                            map: { ...map, terrain: cell('barrier') },
                        },
                    },
                    { actionIndex: 4 }
                )
            ).scene?.map;

        expect(
            await rollback([row(4), row(5, cell('difficult'))])
        ).toMatchObject({ terrain: cell('difficult') });
        expect(await rollback([row(4), row(5)])).toBeUndefined();
    });

    it('старий знімок без місцевості або бій без карти — карту не чіпає', async () => {
        const mapped = {
            ...ctx,
            meta: {
                ...ctx.meta,
                map: { cols: 8, rows: 8, background: null, opacity: 0.3 },
            },
        };

        const out = await createRollbackMutation(
            vi.fn(async () => [snapshot]),
            vi.fn(async () => true)
        )(mapped, { actionIndex: 5 });

        expect(out.scene).not.toHaveProperty('map');
    });

    describe('лабіринт у знімку', () => {
        const flat = { cols: 8, rows: 8, background: null, opacity: 0.3 };

        const maze = mazeMap({ exit: { x: 7, y: 7 }, walls: ['1:1:e'] }, 8)
            .maze as MazeConfig;

        const rollbackTo = (
            now: BattleMapConfig,
            snapshotMap: BattleMapConfig
        ) => {
            const state = buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s),
                snapshotMap
            );

            return createRollbackMutation(
                vi.fn(async () => [{ seq: 4, state }]),
                vi.fn(async () => true)
            )({ ...ctx, meta: { ...ctx.meta, map: now } }, { actionIndex: 4 });
        };

        it('знімок без ключа maze — лабіринт не чіпається', async () => {
            const state = buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s)
            );

            const out = await createRollbackMutation(
                vi.fn(async () => [{ seq: 4, state }]),
                vi.fn(async () => true)
            )(
                { ...ctx, meta: { ...ctx.meta, map: { ...flat, maze } } },
                { actionIndex: 4 }
            );

            expect(out.scene).not.toHaveProperty('map');
        });

        it('maze: null при ввімкненому лабіринті — вимикає', async () => {
            const out = await rollbackTo({ ...flat, maze }, flat);

            expect(out.scene?.map?.maze).toBeNull();
        });

        it('maze зі знімка — ставиться', async () => {
            const out = await rollbackTo(
                { ...flat, maze: { ...maze, dark: true } },
                { ...flat, maze }
            );

            expect(out.scene?.map?.maze).toEqual(maze);
        });
    });

    it('стан сцени зі знімка відновлюється; старий знімок без нього — очищений', async () => {
        const now = {
            ...ctx,
            scene: { ...ctx.scene, sceneState: sceneOf({ enemy: true }) },
        };

        const withTokens = buildSnapshotState(
            {
                ...ctx.scene,
                status: 'active',
                sceneState: sceneOf({ ally: true }),
            },
            s,
            diffParticipants(s, s)
        );

        const restored = await createRollbackMutation(
            vi.fn(async () => [{ seq: 4, state: withTokens }]),
            vi.fn(async () => true)
        )(now, { actionIndex: 5 });

        expect(momentumOf(restored.scene?.sceneState ?? undefined)).toEqual({
            ally: true,
        });

        const legacy = await createRollbackMutation(
            vi.fn(async () => [snapshot]),
            vi.fn(async () => true)
        )(now, { actionIndex: 5 });

        expect(legacy.scene?.sceneState).toBeNull();
    });

    it('немає знімків — action_rejected', async () => {
        await expect(
            createRollbackMutation(
                vi.fn(async () => []),
                vi.fn(async () => true)
            )(ctx, { actionIndex: 1 })
        ).rejects.toMatchObject({
            code: 'action_rejected',
            message: REJECT.rollbackLimit,
            params: { count: 20 },
        });
    });

    it('подія вже скасована (подвійний клік) або не існує — action_rejected, без відкату', async () => {
        const load = vi.fn(async () => [snapshot]);

        await expect(
            createRollbackMutation(
                load,
                vi.fn(async () => false)
            )(ctx, { actionIndex: 5 })
        ).rejects.toMatchObject({
            code: 'action_rejected',
        });
        expect(load).not.toHaveBeenCalled();
    });

    describe('стан карти (mapState) за mapStateChanged', () => {
        const stateOf = (edges: string[]) => ({
            removedEdges: edges,
            doors: {},
        });

        const snap = (
            seq: number,
            before: { removedEdges: string[] } | null,
            changed: boolean
        ) => ({
            seq,
            state: buildSnapshotState(
                { ...ctx.scene, status: 'active' },
                s,
                diffParticipants(s, s),
                null,
                {
                    mapState: before ? { ...before, doors: {} } : null,
                    mapStateChanged: changed,
                }
            ),
        });

        const run = (
            snapshots: ReturnType<typeof snap>[],
            current: ReturnType<typeof stateOf> | null,
            actionIndex: number
        ) =>
            createRollbackMutation(
                vi.fn(async () => snapshots),
                vi.fn(async () => true)
            )(
                { ...ctx, meta: { ...ctx.meta, mapState: current } },
                { actionIndex }
            );

        it('(a) remove, потім attack: відкат attack лишає ребро видаленим', async () => {
            const out = await run(
                [snap(5, { removedEdges: ['1:1:e'] }, false)],
                stateOf(['1:1:e']),
                5
            );

            expect(out.scene).not.toHaveProperty('mapState');
        });

        it('(b) відкат самої події remove повертає ребро', async () => {
            const out = await run([snap(4, null, true)], stateOf(['1:1:e']), 4);

            expect(out.scene?.mapState).toEqual({
                removedEdges: [],
                doors: {},
            });
        });

        it('(c) remove, remove, відкат першої: бере перший знімок зі зміною', async () => {
            const out = await run(
                [
                    snap(4, null, true),
                    snap(5, { removedEdges: ['1:1:e'] }, true),
                ],
                stateOf(['1:1:e', '2:2:s']),
                4
            );

            expect(out.scene?.mapState).toEqual({
                removedEdges: [],
                doors: {},
            });
        });

        it('(d) жодної зміни після seq: mapState не в результаті', async () => {
            const out = await run(
                [snap(4, null, false), snap(5, null, false)],
                stateOf(['1:1:e']),
                4
            );

            expect(out.scene).not.toHaveProperty('mapState');
        });
    });
});
