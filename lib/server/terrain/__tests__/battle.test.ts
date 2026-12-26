import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    saveMapTx: vi.fn(async () => ({ released: { urls: ['https://cdn/old.webp'] } })),
}));

vi.mock('@/lib/server/battle-maps/library-service', () => ({
    lockMapRow: vi.fn(),
    saveMapTx: h.saveMapTx,
}));
vi.mock('@/lib/server/battle-maps/background-cleanup', () => ({
    removeUnreferencedBackgrounds: vi.fn(),
}));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: vi.fn(),
    removeBattleMapBackgroundFiles: vi.fn(),
}));

import { battleBinding } from '../battle';

import type { TerrainScene } from '@/types/maps/terrain';

const header = {
    cols: 20,
    rows: 20,
    background: 'https://cdn/old.webp',
    gridOffset: { x: 3, y: 4 },
    backgroundCols: 15.5,
    backgroundRows: 9.5,
    opacity: 0.8,
};

const { gridOffset: _offset, ...placed } = header;

const painted = (cols: number, rows: number) => ({ battle: { cols, rows } }) as TerrainScene;

const tx = {
    battleMap: {
        findUniqueOrThrow: vi.fn(async () => ({
            name: 'Cave',
            mapVersion: 4,
            header,
        })),
    },
    battleMapVersion: {
        findUnique: vi.fn(async () => ({ payload: { header, chunks: {} } })),
    },
};

beforeEach(() => vi.clearAllMocks());

describe('battle terrain bake', () => {
    it('puts the picture on the cells it was painted for and keeps every other map field', async () => {
        const released = await battleBinding.applyBake(
            tx as never,
            'm1',
            {
                sceneVersion: 1,
                bakedUrl: 'https://cdn/new.webp',
                width: 320,
                height: 320,
            },
            painted(20, 20)
        );

        const [, , save, opts] = h.saveMapTx.mock.calls[0] as unknown as [
            unknown,
            string,
            { map: object; name: string; expectedVersion: number },
            { artBaked: boolean; terrainBaked: boolean },
        ];

        expect(save.map).toEqual({
            ...placed,
            background: 'https://cdn/new.webp',
            backgroundCols: 20,
            backgroundRows: 20,
        });
        expect(save.name).toBe('Cave');
        expect(save.expectedVersion).toBe(4);
        expect(opts).toEqual({ artBaked: true, terrainBaked: true });
        expect(released).toEqual(['https://cdn/old.webp']);
    });

    it('a map resized before its bake arrived gets the picture on the painted cells only', async () => {
        await battleBinding.applyBake(
            tx as never,
            'm1',
            { sceneVersion: 1, bakedUrl: 'https://cdn/new.webp', width: 256, height: 224 },
            painted(16, 14)
        );

        const [, , { map }] = h.saveMapTx.mock.calls[0] as unknown as [unknown, string, { map: object }];

        expect(map).toMatchObject({ cols: 20, rows: 20, backgroundCols: 16, backgroundRows: 14 });
    });

    it('stores the anim mask url in the header and drops a stale one when the new bake has none', async () => {
        const call = async (animUrl?: string) => {
            h.saveMapTx.mockClear();

            await battleBinding.applyBake(
                tx as never,
                'm1',
                {
                    sceneVersion: 2,
                    bakedUrl: 'https://cdn/new.webp',
                    ...(animUrl ? { animUrl } : {}),
                    width: 320,
                    height: 320,
                },
                painted(20, 20)
            );

            return (h.saveMapTx.mock.calls[0] as unknown as [unknown, string, { map: Record<string, unknown> }])[2].map;
        };

        expect((await call('https://cdn/anim.png')).terrainAnimUrl).toBe('https://cdn/anim.png');
        expect('terrainAnimUrl' in (await call())).toBe(false);
    });
});
