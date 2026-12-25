// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MapEditorScreen } from '../MapEditorScreen';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import {
    getBattleMap,
    getBattleMapTiles,
    getMapArt,
    saveMapArt,
    updateBattleMap,
} from '@/lib/api/battle-maps';
import { getTerrainScene } from '@/lib/api/terrain';
import { bakeAndUpload } from '@/lib/hooks/battle-maps/map-art-editor/bakeAndUpload';
import { terrainKeys } from '@/lib/hooks/terrain/keys';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene as emptyArt } from '@/lib/utils/battle/map-art/scene';
import { BakeError } from '@/lib/utils/canvas/map-art/bake';
import { emptyScene } from '@/lib/utils/terrain/scene';

enableRealIntl();

const touch = vi.hoisted(() => ({ value: false }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    usePathname: () => '/',
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useCoarsePointer: () => touch.value,
}));
vi.mock('@/lib/api/battle-maps', async (orig) => ({
    ...(await orig<object>()),
    getBattleMap: vi.fn(),
    getBattleMapTiles: vi.fn(),
    getMapArt: vi.fn(),
    saveMapArt: vi.fn(),
    updateBattleMap: vi.fn(),
}));
vi.mock('@/lib/hooks/battle-maps/map-art-editor/bakeAndUpload', () => ({ bakeAndUpload: vi.fn() }));
vi.mock('@/lib/api/terrain', async (orig) => ({
    ...(await orig<object>()),
    getTerrainScene: vi.fn(),
}));
vi.mock('@/components/battle/map', () => ({ BattleMap: () => <p>battle-map</p> }));
vi.mock('@/components/terrain/battle/LazyBattleTerrainEditor', () => ({
    LazyBattleTerrainEditor: ({ mapName, onClose }: { mapName: string; onClose(saved: boolean): void }) => (
        <div role="dialog" aria-label={`painter ${mapName}`}>
            <button onClick={() => onClose(true)}>close-saved</button>
            <button onClick={() => onClose(false)}>close-plain</button>
        </div>
    ),
}));

const PICTURE = 'https://cdn/photo.webp';

const mapOf = (over: Record<string, unknown> = {}, version = 1) =>
    ({
        id: 'm1',
        name: 'Cave',
        version,
        updatedAt: '',
        map: { cols: 10, rows: 8, background: null, opacity: 1, ...over },
        walls: [],
        bars: [],
    }) as never;

const terrain = (cols = 10, rows = 8) =>
    ({
        scene: emptyScene('battle', { w: cols * 16, h: rows * 16 }, 'color', 1, 'grass'),
        sceneVersion: 3,
        bakedSceneVersion: 3,
    }) as never;

const REF = { kind: 'battle', campaignId: 'c1', mapId: 'm1' } as const;

const painter = () => screen.queryByRole('dialog', { name: 'painter Cave' });

const button = (name: string) => screen.queryByRole('button', { name });

async function mount() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    await renderWithIntl(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <MapEditorScreen campaignId="c1" mapId="m1" />
            </ConfirmProvider>
        </QueryClientProvider>,
        {
            locale: 'en',
            namespaces: ['common', 'validation', 'maps', 'terrainEntry', 'battleSetup', 'battle', 'gameTerms', 'tileLabels', 'mapStamps', 'battleTerms'],
        }
    );

    return client;
}

const openArt = async () =>
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Art' }));

const question = () => screen.findByRole('alertdialog');

beforeEach(() => {
    touch.value = false;
    vi.mocked(getBattleMap).mockResolvedValue(mapOf());
    vi.mocked(getBattleMapTiles).mockResolvedValue({ version: 1, chunks: {} } as never);
    vi.mocked(getMapArt).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
    vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('a map whose size changed under its picture', () => {
    const PLACED = { background: PICTURE, backgroundCols: 10, backgroundRows: 8, artBaked: true };

    const widenAndSave = async () => {
        const cols = await screen.findByLabelText('Columns');

        fireEvent.change(cols, { target: { value: '14' } });
        fireEvent.blur(cols);
        fireEvent.click(screen.getByRole('button', { name: 'Save map' }));
    };

    it('painted terrain: the save says that the picture is of the old size, whatever panel is open', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue(terrain());
        vi.mocked(getBattleMap).mockResolvedValue(mapOf({ ...PLACED, terrainBaked: true }));
        vi.mocked(updateBattleMap).mockResolvedValue({ version: 2 } as never);

        await mount();
        await waitFor(() => expect(painter()).toBeTruthy());
        fireEvent.click(screen.getByText('close-plain'));
        fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Map' }));
        await widenAndSave();

        expect(await screen.findByText(/The map size changed after it was painted/)).toBeTruthy();
        expect(screen.queryByText('Map saved')).toBeNull();
        expect(vi.mocked(updateBattleMap).mock.calls[0][2].map).toMatchObject({
            cols: 14,
            backgroundCols: 10,
            backgroundRows: 8,
        });
    });

    it('art that could not be baked: the save says that the picture is out of date', async () => {
        const art = {
            scene: emptyArt(),
            sceneVersion: 2,
            bakedSceneVersion: 2,
            bakedUrl: PICTURE,
            bakedAt: null,
        };

        vi.mocked(getBattleMap).mockResolvedValue(mapOf(PLACED));
        vi.mocked(getMapArt).mockResolvedValue(art);
        vi.mocked(bakeAndUpload).mockRejectedValue(new BakeError('too-large'));
        vi.mocked(saveMapArt).mockResolvedValue({
            brief: { version: 2 },
            art,
            patch: { background: PICTURE, backgroundCols: 10, backgroundRows: 8, walls: [], bars: [] },
        } as never);

        await mount();
        fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Map' }));
        await widenAndSave();
        fireEvent.click(within(await question()).getByRole('button', { name: 'Got it' }));

        expect(await screen.findByText(/The background is out of date/)).toBeTruthy();
        expect(screen.queryByText('Map saved')).toBeNull();
        expect(vi.mocked(saveMapArt).mock.calls[0][2]).not.toHaveProperty('bakedUrl');
    });
});

describe('the way into the terrain painter', () => {
    it('opens at once on a map with neither art nor a picture', async () => {
        await mount();
        fireEvent.click(await screen.findByRole('button', { name: 'Paint terrain' }));

        await waitFor(() => expect(painter()).toBeTruthy());
        expect(screen.queryByText('battle-map')).toBeNull();
    });

    it.each([
        ['art', 'Turn the art into terrain?', 'Turn and open'],
        ['a picture', 'Replace the map picture?', 'Paint'],
    ])('asks what is replaced on a map with %s', async (what, title, confirm) => {
        vi.mocked(getBattleMap).mockResolvedValue(mapOf({ background: PICTURE }));

        if (what === 'art') vi.mocked(getMapArt).mockResolvedValue({ scene: emptyArt(), sceneVersion: 2 } as never);

        await mount();
        await openArt();
        fireEvent.click(await screen.findByRole('button', { name: 'Paint terrain' }));

        expect(within(await question()).getByText(title)).toBeTruthy();
        fireEvent.click(within(await question()).getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
        expect(painter()).toBeNull();

        fireEvent.click(await screen.findByRole('button', { name: 'Paint terrain' }));
        fireEvent.click(within(await question()).getByRole('button', { name: confirm }));
        await waitFor(() => expect(painter()).toBeTruthy());
    });

    it('a painted map opens in the painter, and behind it there are no art tools', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue(terrain());
        vi.mocked(getBattleMap).mockResolvedValue(mapOf({ background: PICTURE }));
        // art from before the terrain is still stored
        vi.mocked(getMapArt).mockResolvedValue({ scene: emptyArt(), sceneVersion: 2 } as never);

        await mount();
        await waitFor(() => expect(painter()).toBeTruthy());
        fireEvent.click(screen.getByText('close-plain'));

        expect(await screen.findByRole('button', { name: 'Edit terrain' })).toBeEnabled();
        expect(painter()).toBeNull();
        expect(button('Start art')).toBeNull();
        expect(button('Generate')).toBeNull();
        expect(screen.queryByRole('radio', { name: 'Tools' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Edit terrain' }));
        await waitFor(() => expect(painter()).toBeTruthy());
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('after the first save the editor starts from the saved map and loses the art tools', async () => {
        const client = await mount();

        fireEvent.click(await screen.findByRole('button', { name: 'Paint terrain' }));
        await waitFor(() => expect(painter()).toBeTruthy());

        vi.mocked(getBattleMap).mockClear().mockResolvedValue(mapOf({ background: PICTURE }, 2));
        client.setQueryData(terrainKeys.scene(REF), terrain());
        fireEvent.click(screen.getByText('close-saved'));

        expect(await screen.findByRole('button', { name: 'Edit terrain' })).toBeTruthy();
        expect(getBattleMap).toHaveBeenCalledTimes(1);
        expect(button('Start art')).toBeNull();
    });

    it('a map painted in another tab meanwhile is not offered for art', async () => {
        await mount();
        fireEvent.click(await screen.findByRole('button', { name: 'Paint terrain' }));
        await waitFor(() => expect(painter()).toBeTruthy());

        vi.mocked(getTerrainScene).mockResolvedValue(terrain());
        fireEvent.click(screen.getByText('close-plain'));

        expect(await screen.findByRole('button', { name: 'Edit terrain' })).toBeTruthy();
    });

    it('waits for unsaved edits of the map', async () => {
        await mount();
        fireEvent.change(await screen.findByRole('textbox', { name: 'Map name' }), { target: { value: 'Crypt' } });

        expect(button('Paint terrain')).toBeDisabled();
        expect(screen.getByText(/Save the map changes first/)).toBeTruthy();
    });

    it('a painted map that outgrew the painter stays in the editor and says why', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue(terrain());
        vi.mocked(getBattleMap).mockResolvedValue(mapOf({ cols: 200 }));

        await mount();

        expect(await screen.findByRole('button', { name: 'Edit terrain' })).toBeDisabled();
        expect(screen.getByText(/up to 128 cells per side/)).toBeTruthy();
        expect(painter()).toBeNull();
    });

    it('a failed read of the terrain is an error to retry, not an editor the server refuses', async () => {
        vi.mocked(getTerrainScene).mockRejectedValueOnce(new Error('offline'));

        await mount();
        fireEvent.click(within(await screen.findByRole('alert')).getByRole('button'));

        expect(await screen.findByRole('button', { name: 'Paint terrain' })).toBeTruthy();
    });

    it('never opens on a touch device', async () => {
        touch.value = true;
        vi.mocked(getTerrainScene).mockResolvedValue(terrain());

        await mount();

        expect(painter()).toBeNull();
        expect(getTerrainScene).not.toHaveBeenCalled();
    });
});
