// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapEditorScreen } from '../MapEditorScreen';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { makeT } from '@/lib/i18n/test/mock-t';
import ukTileLabels from '@/messages/uk/tileLabels.json';

const touch = vi.hoisted(() => ({ value: false }));

const query = vi.hoisted(() => ({
    value: { isPending: true, isError: false } as Record<string, unknown>,
}));

const tileSaveMutation = vi.hoisted(() => vi.fn());

const artSave = vi.hoisted(() => vi.fn());

const artRecord = vi.hoisted(() => ({
    value: {
        scene: null,
        sceneVersion: 0,
        bakedSceneVersion: null,
        bakedUrl: null,
        bakedAt: null,
    } as Record<string, unknown>,
}));

const battleMapCapture = vi.hoisted(() => ({
    current: null as {
        map: {
            background: string | null;
            cols?: number;
            rows?: number;
            walls?: string[];
            doors?: Record<string, unknown>;
        };
        editing: { edges: unknown };
        actions: { onStroke: (points: { x: number; y: number }[]) => void };
    } | null,
}));

vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useTranslations: (namespace?: string) => {
        if (namespace !== 'tileLabels') return makeT(namespace);

        const labels = ukTileLabels as Record<string, string>;

        return Object.assign((key: string) => labels[key] ?? key, {
            has: (key: string) => key in labels,
        });
    },
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useCoarsePointer: () => touch.value,
    useUnsavedChangesGuard: () => undefined,
}));
vi.mock('@/lib/hooks/battle-maps/library/useBattleMaps', async (orig) => ({
    ...(await orig<object>()),
    useBattleMap: () => query.value,
}));
vi.mock('@/lib/api/battle-maps', async (orig) => ({
    ...(await orig<object>()),
    patchBattleMapTiles: tileSaveMutation,
}));
vi.mock('@/lib/hooks/battle-maps/editor/useMapEditorData', () => ({
    useMapEditorData: () => ({
        isPending: false,
        isError: false,
        data: { tiles: { version: 1, chunks: {} }, art: artRecord.value },
    }),
}));
vi.mock('@/lib/hooks/battle-maps/map-art-editor/useMapArtSave', () => ({
    useMapArtSave: () => ({
        save: artSave,
        phase: 'idle',
        needsBake: false,
        lastBake: null,
        isSaving: false,
    }),
}));
vi.mock('@/lib/hooks/terrain/useBattleTerrain', () => ({
    useBattleTerrain: () => ({ data: { scene: null, sceneVersion: 0 } }),
}));
vi.mock('@/components/battle/map', () => ({
    BattleMap: (props: {
        map: {
            background: string | null;
            cols?: number;
            rows?: number;
            walls?: string[];
            doors?: Record<string, unknown>;
        };
        editing: { edges: unknown };
        actions: { onStroke: (points: { x: number; y: number }[]) => void };
    }) => {
        battleMapCapture.current = props;

        return null;
    },
}));
vi.mock('next/link', () => ({
    default: ({
        children,
        href,
    }: {
        children: React.ReactNode;
        href: string;
    }) => <a href={href}>{children}</a>,
}));

afterEach(() => {
    cleanup();
    tileSaveMutation.mockReset();
    artSave.mockReset();
});

function renderTileEditor() {
    touch.value = false;
    query.value = {
        isPending: false,
        isError: false,
        isFetchedAfterMount: true,
        data: {
            id: 'm1',
            name: 'Cave',
            cols: 10,
            rows: 8,
            version: 1,
            updatedAt: '',
            map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
            walls: [],
            bars: [],
        },
    };

    render(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmContext.Provider value={vi.fn() as never}>
                <MapEditorScreen campaignId="c1" mapId="m1" />
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    fireEvent.mouseDown(
        screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
    );
}

function renderArtEditor(map: Record<string, unknown> = {}) {
    touch.value = false;
    query.value = {
        isPending: false,
        isError: false,
        isFetchedAfterMount: true,
        data: {
            id: 'm1',
            name: 'Cave',
            cols: 10,
            rows: 8,
            version: 1,
            updatedAt: '',
            map: {
                cols: 10,
                rows: 8,
                background: null,
                opacity: 0.35,
                ...map,
            },
            walls: [],
            bars: [],
        },
    };

    render(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmContext.Provider value={vi.fn() as never}>
                <MapEditorScreen campaignId="c1" mapId="m1" />
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );
}

describe('MapEditorScreen', () => {
    it('on touch devices shows the desktop-only notice instead of the editor', () => {
        touch.value = true;
        render(<MapEditorScreen campaignId="c1" mapId="m1" />);

        expect(screen.getByText('maps.editor.desktopOnly')).toBeTruthy();
        expect(
            screen.getByRole('link', { name: /maps.editor.back/ })
        ).toBeTruthy();
    });

    it('on desktop does not show the notice', () => {
        touch.value = false;
        render(<MapEditorScreen campaignId="c1" mapId="m1" />);

        expect(screen.queryByText('maps.editor.desktopOnly')).toBeNull();
    });

    it('renders the background, cell and edge panels', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
                walls: [],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.modes.map' })
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.background' })
        );

        expect(
            screen.getByText('battleSetup.map.defaultBackground')
        ).toBeTruthy();

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.cells' })
        );
        expect(screen.getByText('battleSetup.map.tools.wall')).toBeTruthy();

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.edges' })
        );
        expect(
            screen.getByText('battleSetup.map.tools.edge-wall')
        ).toBeTruthy();

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );
        expect(
            screen.getByRole('group', { name: 'maps.editor.tiles.tools' })
        ).toBeTruthy();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.tiles' })
        ).toBeNull();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.effects' })
        ).toBeNull();
    });

    it('disables edge editing and hides the photo while the tile panel is active', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: {
                    cols: 10,
                    rows: 8,
                    background:
                        'https://demo.supabase.co/storage/v1/object/public/battle-maps/cave.png',
                    opacity: 0.35,
                },
                walls: [],
                bars: [],
            },
        };

        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.edges' })
        );
        fireEvent.click(
            screen.getByRole('button', {
                name: 'battleSetup.map.tools.edge-wall',
            })
        );
        expect(battleMapCapture.current?.editing.edges).toBeTruthy();

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );

        expect(battleMapCapture.current?.editing.edges).toBeFalsy();
        expect(battleMapCapture.current?.map.background).toBeNull();
    });

    it('shows image previews for the selected tile layer palette', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
                walls: [],
                bars: [],
            },
        };

        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );

        const selectedTileName = 'Бочка';

        const selectedTileCard = screen.getByRole('button', {
            name: selectedTileName,
        });

        expect(selectedTileCard.querySelector('img')).toBeTruthy();
        expect(
            screen
                .getByRole('button', { name: 'maps.editor.tiles.tool.brush' })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('allows 120 columns on a map without a background', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
                walls: [],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );
        expect(
            screen.getByRole('group', { name: 'maps.editor.tiles.tools' })
        ).toBeTruthy();
        expect(battleMapCapture.current?.map.background).toBeNull();

        const cols = document.getElementById('map-cols') as HTMLInputElement;

        fireEvent.change(cols, { target: { value: '120' } });
        fireEvent.blur(cols);
        expect(cols.value).toBe('120');
    });

    it('keeps the walls while a longer column count is being typed', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 30,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 30, rows: 8, background: null, opacity: 0.35 },
                walls: ['7:1:e'],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        );
        expect(
            screen.getByRole('group', { name: 'maps.editor.tiles.tools' })
        ).toBeTruthy();
        expect(battleMapCapture.current?.map.background).toBeNull();

        const cols = document.getElementById('map-cols') as HTMLInputElement;

        for (const value of ['4', '40'])
            fireEvent.change(cols, { target: { value } });

        fireEvent.blur(cols);
        expect(battleMapCapture.current?.map.cols).toBe(40);
        expect(battleMapCapture.current?.map.walls).toEqual(['7:1:e']);
    });

    it('hides the whole tile UI on a hex map', () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: {
                    cols: 10,
                    rows: 8,
                    background: null,
                    opacity: 0.35,
                    gridType: 'hex',
                },
                walls: [],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        expect(
            screen.queryByRole('group', { name: 'maps.editor.tiles.tools' })
        ).toBeNull();
        expect(screen.queryByText('maps.editor.tiles.save')).toBeNull();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.objects' })
        ).toBeNull();
        expect(screen.getByText('maps.editor.hexHint')).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'maps.editor.panels.art' })
        ).toBeTruthy();
    });

    it('offers starting art on a map without a background and swaps the tabs once started', () => {
        renderArtEditor();

        expect(
            screen
                .getByRole('tab', { name: 'maps.editor.panels.art' })
                .getAttribute('data-state')
        ).toBe('active');

        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.start' })
        );

        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.background' })
        ).toBeNull();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.edges' })
        ).toBeNull();
        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.modes.map' })
        );
        expect(screen.getByText('battleSetup.map.tools.wall')).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'maps.editor.panels.objects' })
        ).toBeTruthy();
    });

    it('starts on the background panel for a photo map without art', () => {
        renderArtEditor({
            background:
                'https://demo.supabase.co/storage/v1/object/public/battle-maps/cave.png',
        });

        expect(
            screen
                .getByRole('tab', { name: 'maps.editor.panels.background' })
                .getAttribute('data-state')
        ).toBe('active');
    });

    it('enables edge editing for the wall art tool and saves through the art hook', () => {
        renderArtEditor();

        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.start' })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.tool.wall' })
        );

        expect(battleMapCapture.current?.editing.edges).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.tool.floor' })
        );
        act(() => battleMapCapture.current?.actions.onStroke([{ x: 1, y: 1 }]));

        const save = screen.getByRole('button', {
            name: 'maps.editor.saveMap',
        }) as HTMLButtonElement;

        expect(save.disabled).toBe(false);
        fireEvent.click(save);
        expect(artSave).toHaveBeenCalledTimes(1);
    });

    it('imports a UVTT file into the editor draft without saving it', async () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
                walls: [],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.modes.map' })
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.background' })
        );

        const content = JSON.stringify({
            image: 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAK',
            resolution: {
                map_origin: [0, 0],
                map_size: { x: 8, y: 6 },
                pixels_per_grid: 10,
            },
            line_of_sight: [[20, 10, 40, 10]],
        });

        fireEvent.change(
            screen.getByLabelText('maps.editor.import.chooseFile'),
            {
                target: {
                    files: [
                        new File([content], 'scene.uvtt', {
                            type: 'application/json',
                        }),
                    ],
                },
            }
        );

        await screen.findByText('maps.editor.import.help');
        expect(battleMapCapture.current?.map).toMatchObject({
            cols: 8,
            rows: 6,
            backgroundCols: 1,
            walls: ['2:0:s', '3:0:s'],
        });
        expect(tileSaveMutation).not.toHaveBeenCalled();
        expect(
            screen
                .getByRole('button', { name: 'maps.editor.saveMap' })
                .hasAttribute('disabled')
        ).toBe(false);
    });

    it('reports skipped UVTT geometry after an import', async () => {
        touch.value = false;
        query.value = {
            isPending: false,
            isError: false,
            isFetchedAfterMount: true,
            data: {
                id: 'm1',
                name: 'Cave',
                cols: 10,
                rows: 8,
                version: 1,
                updatedAt: '',
                map: { cols: 10, rows: 8, background: null, opacity: 0.35 },
                walls: [],
                bars: [],
            },
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <ConfirmContext.Provider value={vi.fn() as never}>
                    <MapEditorScreen campaignId="c1" mapId="m1" />
                </ConfirmContext.Provider>
            </QueryClientProvider>
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.modes.map' })
        );

        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'maps.editor.panels.background' })
        );

        const content = JSON.stringify({
            image: 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAK',
            resolution: {
                map_origin: [0, 0],
                map_size: { x: 8, y: 6 },
                pixels_per_grid: 10,
            },
            line_of_sight: [
                [20, 10, 40, 10],
                [0, 0, 30, 30],
            ],
        });

        fireEvent.change(
            screen.getByLabelText('maps.editor.import.chooseFile'),
            {
                target: {
                    files: [
                        new File([content], 'scene.uvtt', {
                            type: 'application/json',
                        }),
                    ],
                },
            }
        );

        expect(
            await screen.findByText(/maps\.editor\.import\.warnings\.diagonal/)
        ).toBeTruthy();
    });

    it('filters texture cards by their localized label', () => {
        renderTileEditor();

        const search = screen.getByRole('searchbox', {
            name: 'maps.editor.tiles.search',
        });

        fireEvent.change(search, { target: { value: 'БОЧ' } });

        expect(screen.getByRole('button', { name: 'Бочка' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Лава · 1' })).toBeNull();
    });

    it('offers only the objects palette without layer switches', () => {
        renderTileEditor();

        expect(screen.getByRole('button', { name: 'Бочка' })).toBeTruthy();
        expect(
            screen.queryByRole('button', {
                name: 'maps.editor.tiles.layer.ground',
            })
        ).toBeNull();
        expect(
            screen.queryByRole('button', { name: "Кам'яна підлога" })
        ).toBeNull();
    });

    it('supports keyboard undo and redo while preserving shortcuts in the search field', () => {
        renderTileEditor();

        act(() => battleMapCapture.current?.actions.onStroke([{ x: 2, y: 3 }]));

        const save = screen.getByRole('button', {
            name: 'maps.editor.tiles.save',
        }) as HTMLButtonElement;

        const search = screen.getByRole('searchbox', {
            name: 'maps.editor.tiles.search',
        });

        expect(save.disabled).toBe(false);

        fireEvent.keyDown(search, { key: 'z', ctrlKey: true });
        expect(save.disabled).toBe(false);

        fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
        expect(save.disabled).toBe(true);

        fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
        expect(save.disabled).toBe(false);
    });

    it('saves dirty tile patches and marks them clean after success', async () => {
        tileSaveMutation.mockResolvedValue({ version: 2 });
        renderTileEditor();

        act(() => battleMapCapture.current?.actions.onStroke([{ x: 2, y: 3 }]));

        const save = screen.getByRole('button', {
            name: 'maps.editor.tiles.save',
        }) as HTMLButtonElement;

        fireEvent.click(save);

        await waitFor(() => expect(save.disabled).toBe(true));
        expect(tileSaveMutation).toHaveBeenCalledWith('c1', 'm1', {
            expectedVersion: 1,
            saveId: expect.any(String),
            patches: [
                expect.objectContaining({
                    layer: 'objects',
                    cx: 0,
                    cy: 0,
                    data: expect.any(String),
                }),
            ],
        });
    });

    it('waits for the stored map: a copy left by an earlier visit is older than what that visit saved', () => {
        renderTileEditor();
        cleanup();

        query.value = { ...query.value, isFetchedAfterMount: false };
        render(<MapEditorScreen campaignId="c1" mapId="m1" />);

        expect(screen.queryByRole('tab')).toBeNull();
    });
});
