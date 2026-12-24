// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleTerrainEditor } from '../BattleTerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { getMapArt } from '@/lib/api/battle-maps';
import { getTerrainScene, putTerrainScene } from '@/lib/api/terrain';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import { CHUNK_CELLS } from '@/lib/utils/battle/map-storage/chunk-key';

const captured = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

vi.mock('@/components/terrain/editor/TerrainEditor', () => ({
    TerrainEditor: (props: Record<string, unknown>) => {
        captured.props = props;

        return <div data-testid="terrain-editor" />;
    },
}));

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: vi.fn(),
    putTerrainScene: vi.fn(),
    fetchMaskBlob: vi.fn(),
}));

vi.mock('@/lib/api/battle-maps', () => ({
    getMapArt: vi.fn(),
    getBattleMap: vi.fn(async () => ({
        version: 1,
        map: { cols: 2, rows: 2, background: null, opacity: 1 },
        walls: [],
        bars: [],
    })),
}));

const floors = () => {
    const chunk = new Uint16Array(CHUNK_CELLS);

    chunk[0] = 2;
    chunk[1] = 2;
    chunk[16] = 51;

    return encodeFloors({ '0:0': chunk });
};

function mount() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmProvider>
                <BattleTerrainEditor
                    campaignId="c"
                    mapId="m"
                    getSaveBase={async () => undefined}
                    onClose={vi.fn()}
                />
            </ConfirmProvider>
        </QueryClientProvider>
    );
}

afterEach(() => {
    cleanup();
    captured.props = null;
});

describe('BattleTerrainEditor', () => {
    it('opens a legacy scene converted, without saving anything', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(getMapArt).mockResolvedValue({
            scene: { ...emptyScene(), floors: floors() },
            sceneVersion: 1,
        } as never);

        mount();

        await waitFor(() => expect(screen.getByTestId('terrain-editor')).toBeTruthy());

        const scene = captured.props?.initialScene as { base: string; materials: string[]; battle: unknown };

        expect(scene.base).toBe('grass');
        expect(scene.materials).toEqual(['lava']);
        expect(captured.props?.initialMasks).toBeDefined();
        expect(putTerrainScene).not.toHaveBeenCalled();
    });

    it('opens an empty battle scene when there is neither terrain nor legacy art', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(getMapArt).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);

        mount();

        await waitFor(() => expect(screen.getByTestId('terrain-editor')).toBeTruthy());

        expect((captured.props?.initialScene as { mode: string }).mode).toBe('battle');
    });
});
