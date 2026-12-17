// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBattleTerrainSave } from '../useBattleTerrainSave';

import { putTerrainScene } from '@/lib/api/terrain';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainOwnerRef } from '@/types/terrain';

vi.mock('@/lib/api/terrain', () => ({
    putTerrainScene: vi.fn(),
    uploadTerrainImage: vi.fn(),
}));

const ref: TerrainOwnerRef = { kind: 'battle', campaignId: 'c', mapId: 'm' };

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

function setup() {
    const scene = emptyScene('battle', { w: 48, h: 16 }, 'color', 1, 'grass');

    scene.materials = ['deep-water'];

    const masks = createMaskSet(48, 16, 1);

    for (let y = 0; y < 16; y++)
        for (let x = 16; x < 32; x++) masks.data[0][(y * 48 + x) * 4] = 255;

    const map = {
        name: 'M',
        expectedVersion: 3,
        walls: [],
        bars: [],
        map: {
            cols: 3,
            rows: 1,
            terrain: {
                '0:0': { kind: 'barrier' },
                '1:0': { kind: 'difficult', difficult: true, origin: 'art' },
                '2:0': { kind: 'feature', cover: 'half' },
            },
        },
    } as unknown as BattleMapSaveInput;

    return { scene, masks, map };
}

describe('useBattleTerrainSave', () => {
    beforeEach(() => {
        vi.mocked(putTerrainScene).mockReset().mockResolvedValue({ sceneVersion: 2 } as never);
    });

    it('sends derived blocked cells and keeps manual terrain, dropping stale art cells', async () => {
        const { result } = renderHook(() => useBattleTerrainSave(ref), { wrapper });

        const { scene, masks, map } = setup();

        await act(async () => {
            await result.current.save({ scene, masks, dirtyMasks: new Set(), map });
        });

        const body = vi.mocked(putTerrainScene).mock.calls[0][1];

        expect(body.save?.map.blocked).toEqual(['1:0']);
        expect(body.save?.map.terrain).toEqual({
            '0:0': { kind: 'barrier' },
            '2:0': { kind: 'feature', cover: 'half' },
        });
        expect(body.save?.expectedVersion).toBe(3);
    });
});
