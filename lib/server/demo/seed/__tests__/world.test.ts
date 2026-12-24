import { describe, expect, it } from 'vitest';

import { demoIds } from '../ids';
import type { SeedCtx, Tx } from '../lib';
import { demoIdOf, resolveTokens } from '../tokens';
import { seedWorld } from '../world';

import '@/lib/test/install-systems';
import { demoPack } from '@/lib/server/demo/pack';

type Row = Record<string, unknown>;

describe('seedWorld', () => {
    const ids = demoIds('c1');

    const ctx: SeedCtx = {
        campaignId: 'c1',
        userId: 'u1',
        ids,
        pack: resolveTokens(demoPack(), {
            demo: (path) => demoIdOf(ids, path),
            srd: (_table, name) => name,
        }),
    };

    const written = async () => {
        const rows: Record<string, Row[]> = {};

        const tx = new Proxy(
            {},
            {
                get: (_tx, model: string) => ({
                    deleteMany: async () => undefined,
                    create: async ({ data }: { data: Row }) =>
                        void (rows[model] ??= []).push(data),
                    createMany: async ({ data }: { data: Row[] }) =>
                        void (rows[model] ??= []).push(...data),
                }),
            }
        ) as Tx;

        await seedWorld(tx, ctx);

        return rows;
    };

    it('logs the walk: each step starts where the last one ended, a rest names no marker', async () => {
        const { worldTravelLog: log } = await written();

        expect(log[0].from).toBeUndefined();
        expect(log.slice(1).map((step) => step.from)).toEqual(
            log.slice(0, -1).map((step) => step.to)
        );
        expect(log.map((step) => step.toMarkerId)).toEqual([
            ids.markers.village,
            ids.markers.crossing,
            ids.markers.tower,
            ids.markers.grove,
            null,
        ]);
    });

    it('opens the fog along the walk for every hero and leaves them at its end', async () => {
        const { worldReveal, worldPosition } = await written();

        const heroes = Object.values(ids.characters);

        for (const id of heroes)
            expect(
                worldReveal.filter((row) => row.characterId === id)
            ).toHaveLength(3);

        expect(worldPosition.map((row) => row.characterId)).toEqual(heroes);

        for (const { x, y } of worldPosition) {
            expect(x).toBeCloseTo(0.56, 1);
            expect(y).toBeCloseTo(0.43, 1);
        }
    });
});
