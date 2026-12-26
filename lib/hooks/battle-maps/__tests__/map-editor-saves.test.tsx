// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeMapServer, type FakeMapServer } from './fake-map-server';

import { useMapEditorSession } from '@/lib/hooks/battle-maps/editor/useMapEditorSession';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { emptyScene } from '@/lib/utils/battle/map-art';
import { bakedBackgroundSpan } from '@/lib/utils/battle/map-art/bake-size';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { BattleMapFull } from '@/types/maps/battle-map';
import type { TerrainScene } from '@/types/maps/terrain';

const files = vi.hoisted(() => ({
    kept: new Set<string>(),
    count: 0,
    /** The size of the map every baked picture was painted for. */
    sizes: new Map<unknown, { cols: number; rows: number }>(),
    bakeFails: false,
}));

vi.mock('@/lib/api/battle-map-background', () => ({
    uploadBattleMapBackground: async (_campaignId: string, blob: Blob) => {
        const url = `https://cdn.test/picture-${++files.count}.webp`;

        const size = files.sizes.get(blob);

        if (size) files.sizes.set(url, size);

        files.kept.add(url);

        return url;
    },
    discardBattleMapBackground: async (_campaignId: string, url: string) => {
        files.kept.delete(url);
    },
}));
vi.mock('@/lib/utils/canvas/map-art/bake', async (orig) => {
    const real = await orig<typeof import('@/lib/utils/canvas/map-art/bake')>();

    return {
        ...real,
        bakeScene: async ({ map }: { map: { cols: number; rows: number } }) => {
            if (files.bakeFails) throw new real.BakeError('too-large');

            const blob = new Blob(['x']);

            files.sizes.set(blob, { cols: map.cols, rows: map.rows });

            return { blob, cellPx: 64, width: 1, height: 1, ms: 1 };
        },
    };
});
vi.mock('@/lib/utils/canvas/map-art/assets', () => ({
    artTextureUrls: () => [],
    loadArtAssets: async () => ({ get: () => undefined }),
}));
vi.mock('@/lib/utils/battle/uvtt/normalize-background', () => ({
    normalizeUvttBackground: async () => new Blob(['x'], { type: 'image/webp' }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useImageSize: () => null,
    useUnsavedChangesGuard: () => undefined,
}));

const OLD_PICTURE = 'https://cdn.test/old.webp';

const drawnScene = () => ({ ...emptyScene(), walls: { '1:1:e': 'stone' }, blocked: { '9:9': null } });

const notices: string[] = [];

const confirm = vi.fn(async (question: { title?: string; description?: string }) => {
    if (!question.title?.includes('confirmDetach')) notices.push(String(question.description));

    return question.description !== 'maps.editor.conflict';
});

function openEditor(server: FakeMapServer, terrain: TerrainScene | null = null) {
    vi.stubGlobal('fetch', server.fetch);

    const client = new QueryClient({
        defaultOptions: { queries: { staleTime: 60_000, retry: false } },
    });

    const input = {
        campaignId: 'c1',
        source: server.full() as BattleMapFull,
        data: { tiles: server.tiles(), art: server.state.art },
        terrain: { scene: terrain, openPainter: () => undefined },
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={confirm as never}>{children}</ConfirmContext.Provider>
        </QueryClientProvider>
    );

    const { result } = renderHook(() => useMapEditorSession(input), { wrapper });

    const now = () => result.current;

    const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    /** The one Save button of the header. */
    const pressSave = () =>
        now().art.editor.active ? now().art.save.save() : now().draft.save();

    const startArt = () => {
        if (!now().art.editor.active) act(() => now().art.editor.start());
    };

    const drawRoom = (x: number, y: number) => {
        startArt();
        act(() => now().art.editor.setTool('room'));
        act(() => now().art.editor.onCellStroke([{ x, y }, { x: x + 1, y: y + 1 }]));
    };

    const placeObject = (x: number, y: number) =>
        act(() => now().workspace.tileEditor.onStroke([{ x, y }]));

    const saveObjects = async () => {
        act(() => void now().tileSave.save());
        await settle();
        await waitFor(() => expect(now().tileSave.isPending).toBe(false));
    };

    const save = async () => {
        await act(async () => {
            await pressSave();
        });
        await settle();
    };

    const detach = async () => {
        act(() => now().art.detaching.detach());
        await settle();
        await waitFor(() => expect(now().art.detaching.isPending).toBe(false));
    };

    return {
        now,
        settle,
        startArt,
        drawRoom,
        placeObject,
        save,
        saveObjects,
        detach,
        pressSave,
        dirty: () => ({
            map: now().draft.isDirty,
            art: now().art.editor.isDirty,
            objects: now().workspace.tileEditor.isDirty,
        }),
        walls: () => Object.keys(now().art.editor.scene?.walls ?? {}).length,
    };
}

type Editor = ReturnType<typeof openEditor>;

const CLEAN = { map: false, art: false, objects: false };

const storedObjects = (server: FakeMapServer) =>
    Object.values(server.state.tiles).reduce(
        (sum, data) => sum + decodeTileChunk(data).filter(Boolean).length,
        0
    );

const storedWalls = (server: FakeMapServer) => Object.keys(server.state.art.scene?.walls ?? {}).length;

beforeEach(() => {
    files.kept.clear();
    files.count = 0;
    files.sizes.clear();
    files.bakeFails = false;
    notices.length = 0;
    confirm.mockClear();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const STEPS: Record<string, (editor: Editor, server: FakeMapServer, turn: number) => Promise<void>> = {
    'the map': async (editor, server, turn) => {
        const opacity = turn / 10;

        act(() => editor.now().draft.editor.actions.setOpacity(opacity));
        await editor.save();
        expect(server.state.header.opacity).toBe(opacity);
    },
    'a new picture': async (editor, server, turn) => {
        act(() => editor.now().draft.editor.actions.setBackground(`data:image/png;base64,${turn}`));
        await editor.save();
        expect(server.state.header.background).toMatch(/picture-\d+/);
        expect(files.kept.has(String(server.state.header.background))).toBe(true);
    },
    'the art': async (editor, server, turn) => {
        editor.drawRoom(turn * 4, 2);

        const walls = editor.walls();

        await editor.save();
        expect(storedWalls(server)).toBe(walls);
        expect(server.state.header.artBaked).toBe(true);
    },
    'the objects': async (editor, server, turn) => {
        const before = storedObjects(server);

        editor.placeObject(turn * 3, 5);
        await editor.saveObjects();
        expect(storedObjects(server)).toBe(before + 1);
    },
    'a detached art': async (editor, server) => {
        editor.startArt();
        await editor.detach();
        expect(server.state.art.scene).toBeNull();
        expect(server.state.header.artBaked).toBeUndefined();
        expect(editor.now().art.editor.active).toBe(false);
        expect(editor.now().draft.editor.state.map.artBaked).toBeUndefined();
    },
};

const NAMES = Object.keys(STEPS);

const PAIRS = NAMES.flatMap((first) => NAMES.map((second) => [first, second] as const));

describe.each([
    ['a plain map', () => createFakeMapServer()],
    ['a map with baked art', () => createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE })],
])('%s: one save after another', (_name, create) => {
    it.each(PAIRS)('%s, then %s', async (first, second) => {
        const server = create();

        const editor = openEditor(server);

        await STEPS[first](editor, server, 1);
        await STEPS[second](editor, server, 2);

        expect(notices).toEqual([]);
        expect(editor.dirty()).toEqual(CLEAN);
        expect(server.log.filter((line) => !line.endsWith(' 200'))).toEqual([]);
    });
});

it('lamps the art put on the map stay on it after the art is detached and the map saved', async () => {
    const lamp = { id: 'l1', x: 200, y: 200, radius: 200, color: '#ffaa00', intensity: 1 };

    const server = createFakeMapServer({ art: { ...drawnScene(), lights: [lamp] }, bakedUrl: OLD_PICTURE });

    const editor = openEditor(server);

    await STEPS['the art'](editor, server, 1);

    const { lights } = server.state.header;

    expect(lights).toHaveLength(1);

    await STEPS['a detached art'](editor, server, 2);
    await STEPS['the map'](editor, server, 3);
    expect(server.state.header.lights).toEqual(lights);
});

describe('work done while a save runs', () => {
    it('keeps a room drawn while the art is saved, and the next save stores it', async () => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        editor.drawRoom(4, 2);

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        act(() => {
            saving = editor.now().art.save.save();
        });
        await editor.settle();
        editor.drawRoom(8, 2);

        const walls = editor.walls();

        release();
        await act(async () => {
            await saving;
        });

        expect(editor.walls()).toBe(walls);
        expect(storedWalls(server)).toBeLessThan(walls);
        expect(editor.dirty()).toEqual({ ...CLEAN, art: true });

        await editor.save();
        expect(storedWalls(server)).toBe(walls);
        expect(editor.dirty()).toEqual(CLEAN);
        expect(notices).toEqual([]);
    });

    it('keeps an object placed while the objects are saved, with its undo', async () => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        editor.placeObject(1, 1);

        const release = server.hold();

        act(() => void editor.now().tileSave.save());
        await editor.settle();
        editor.placeObject(2, 2);
        release();
        await editor.settle();
        await waitFor(() => expect(editor.now().tileSave.isPending).toBe(false));

        expect(editor.dirty()).toEqual({ ...CLEAN, objects: true });
        expect(editor.now().workspace.tileEditor.canUndo).toBe(true);

        await editor.saveObjects();
        expect(storedObjects(server)).toBe(2);
        expect(editor.dirty()).toEqual(CLEAN);
    });

    it('keeps an edit of the map made while the map is saved', async () => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        act(() => editor.now().draft.editor.actions.setOpacity(0.1));

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        act(() => {
            saving = editor.now().draft.save();
        });
        await editor.settle();
        act(() => editor.now().draft.editor.actions.setOpacity(0.2));
        release();
        await act(async () => {
            await saving;
        });

        expect(editor.dirty()).toEqual({ ...CLEAN, map: true });
        await editor.save();
        expect(server.state.header.opacity).toBe(0.2);
    });

    it('keeps cells and a picture of the map changed while the art is saved', async () => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        editor.drawRoom(4, 2);

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        act(() => {
            saving = editor.now().art.save.save();
        });
        await editor.settle();

        const { map } = editor.now().draft.editor.state;

        const blocked = [...(map.blocked ?? []), '7:7'];

        act(() =>
            editor.now().draft.editor.actions.replaceMap({
                ...map,
                blocked,
                background: 'https://cdn.test/other.webp',
            })
        );
        release();
        await act(async () => {
            await saving;
        });

        expect(editor.now().draft.editor.state.map).toMatchObject({
            blocked,
            background: 'https://cdn.test/other.webp',
        });
        expect(Object.keys(editor.now().draft.editor.state.map.walls ?? [])).not.toHaveLength(0);
        expect(editor.dirty().map).toBe(true);
    });

    it.each([
        ['the art', 'the objects'],
        ['the objects', 'the art'],
    ])('%s and %s saved at the same time both arrive', async (first) => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        editor.drawRoom(4, 2);
        editor.placeObject(1, 1);

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        const saveArt = () => {
            act(() => {
                saving = editor.now().art.save.save();
            });
        };

        if (first === 'the art') saveArt();

        await editor.settle();
        act(() => void editor.now().tileSave.save());
        await editor.settle();

        if (first !== 'the art') saveArt();

        await editor.settle();
        release();
        await act(async () => {
            await saving;
        });
        await waitFor(() => expect(editor.now().tileSave.isPending).toBe(false));
        await waitFor(() => expect(editor.dirty()).toEqual(CLEAN));

        expect(notices).toEqual([]);
        expect(storedObjects(server)).toBe(1);
        expect(storedWalls(server)).toBe(editor.walls());
    });
});

describe('a save without an answer', () => {
    const stored = (server: FakeMapServer) => String(server.state.header.background);

    it('keeps the baked picture the map already points to, and the next save goes through with later strokes', async () => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        editor.drawRoom(4, 2);
        server.answerNext('lost');
        await editor.save();

        expect(stored(server)).toMatch(/picture-1/);
        expect(files.kept.has(stored(server))).toBe(true);
        expect(editor.dirty()).toEqual({ ...CLEAN, art: true });
        expect(notices).toHaveLength(1);

        editor.drawRoom(8, 2);
        await editor.save();

        expect(notices).toHaveLength(1);
        expect(storedWalls(server)).toBe(editor.walls());
        expect(files.kept.has(stored(server))).toBe(true);
        expect(editor.dirty()).toEqual(CLEAN);
    });

    it('keeps an uploaded picture of the map, and the map stays on it after the next save', async () => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        act(() => editor.now().draft.editor.actions.setBackground('data:image/png;base64,AAAA'));
        server.answerNext('lost');
        await editor.save();

        expect(files.kept.has(stored(server))).toBe(true);
        expect(editor.dirty()).toEqual({ ...CLEAN, map: true });

        await editor.save();

        expect(notices).toHaveLength(1);
        expect(editor.now().draft.editor.state.map.background).toBe(stored(server));
        expect(files.kept.has(stored(server))).toBe(true);
        expect(editor.dirty()).toEqual(CLEAN);
    });

    it.each(['lost', 'never-arrived'] as const)('does not turn into a conflict of the objects (%s)', async (answer) => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        editor.placeObject(1, 1);
        server.answerNext(answer);
        await editor.saveObjects();
        expect(editor.now().tileSave.isError).toBe(true);
        expect(editor.dirty()).toEqual({ ...CLEAN, objects: true });

        act(() => editor.now().draft.editor.actions.setOpacity(0.1));
        await editor.save();
        editor.placeObject(2, 2);
        await editor.saveObjects();

        expect(notices).toEqual([]);
        expect(server.state.header.opacity).toBe(0.1);
        expect(storedObjects(server)).toBe(2);
        expect(editor.dirty()).toEqual(CLEAN);
    });

    it('is a conflict when another tab saved after it', async () => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        editor.placeObject(1, 1);
        server.answerNext('lost');
        await editor.saveObjects();
        server.editElsewhere();
        await editor.saveObjects();

        expect(notices).toEqual(['maps.editor.conflict']);
        expect(editor.dirty()).toEqual({ ...CLEAN, objects: true });
    });

    it('removes the picture of a save the server refused', async () => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        editor.drawRoom(4, 2);
        server.answerNext('refused');
        await editor.save();

        expect([...files.kept]).toEqual([]);
        expect(editor.dirty()).toEqual({ ...CLEAN, art: true });

        await editor.save();
        expect(storedWalls(server)).toBe(editor.walls());
        expect(files.kept.has(stored(server))).toBe(true);
    });
});

describe('a change made in another tab', () => {
    it.each(['the map', 'the art', 'the objects', 'a detached art'])('is reported by a save of %s', async (what) => {
        const server = createFakeMapServer(
            what === 'the map' ? {} : { art: drawnScene(), bakedUrl: OLD_PICTURE }
        );

        const editor = openEditor(server);

        server.editElsewhere();

        const before = JSON.stringify(server.state);

        await expect(STEPS[what](editor, server, 1)).rejects.toThrow();

        expect(notices).toEqual(['maps.editor.conflict']);
        expect(JSON.stringify(server.state)).toBe(before);

        const left = { 'the map': 'map', 'the art': 'art', 'the objects': 'objects' }[what];

        expect(editor.dirty()).toEqual(left ? { ...CLEAN, [left]: true } : CLEAN);
        expect(editor.now().art.editor.active).toBe(what !== 'the map');
    });

    it('is reported after an own save too', async () => {
        const server = createFakeMapServer({ art: drawnScene(), bakedUrl: OLD_PICTURE });

        const editor = openEditor(server);

        await STEPS['the art'](editor, server, 1);
        server.editElsewhere();
        await expect(STEPS['the objects'](editor, server, 2)).rejects.toThrow();

        expect(notices).toEqual(['maps.editor.conflict']);
    });
});

describe('objects of a map whose size changed', () => {
    it('objects outside the made smaller map do not block the ones inside, and come back with the size', async () => {
        const server = createFakeMapServer({ header: { cols: 40 } });

        const editor = openEditor(server);

        editor.placeObject(1, 1);
        editor.placeObject(38, 1);
        act(() => editor.now().draft.editor.actions.setSize(20, 20));
        await editor.save();
        await editor.saveObjects();

        expect(storedObjects(server)).toBe(1);
        expect(editor.dirty()).toEqual(CLEAN);

        act(() => editor.now().draft.editor.actions.setSize(40, 20));
        expect(editor.dirty()).toEqual({ ...CLEAN, map: true, objects: true });
        await editor.save();
        await editor.saveObjects();
        expect(storedObjects(server)).toBe(2);
    });

    it('objects on a part of the map that is not saved yet ask to save the map first', async () => {
        const server = createFakeMapServer();

        const editor = openEditor(server);

        act(() => editor.now().draft.editor.actions.setSize(40, 20));
        editor.placeObject(38, 1);
        await editor.saveObjects();

        expect(notices).toEqual(['maps.editor.tiles.saveMapFirst']);
        expect(server.log).toEqual([]);
        expect(editor.dirty()).toEqual({ ...CLEAN, map: true, objects: true });

        await editor.save();
        await editor.saveObjects();
        expect(storedObjects(server)).toBe(1);
        expect(editor.dirty()).toEqual(CLEAN);
    });
});

describe('a baked picture that no longer shows the map', () => {
    const rooms = () => ({ ...emptyScene(), walls: { '1:1:e': 'stone', '12:4:e': 'stone' } });

    const bakedMap = (header: Partial<BattleMapFull['map']> = {}) => {
        const size = { cols: 16, rows: 14, ...header };

        files.sizes.set(OLD_PICTURE, { cols: size.cols, rows: size.rows });

        return createFakeMapServer({ header: size, art: rooms(), bakedUrl: OLD_PICTURE });
    };

    const resize = (editor: Editor, cols: number, rows: number) =>
        act(() => editor.now().draft.editor.actions.setSize(cols, rows));

    /** The picture lies on the cells it was painted for, and only a picture of the whole map hides the walls. */
    const expectTrueInBattle = ({ state: { header } }: FakeMapServer) => {
        const painted = files.sizes.get(header.background) as { cols: number; rows: number };

        const { cols, rows, gridType } = header;

        expect({ cols: header.backgroundCols, rows: header.backgroundRows }).toEqual({
            cols: bakedBackgroundSpan({ ...painted, gridType }).backgroundCols,
            rows: bakedBackgroundSpan({ ...painted, gridType }).backgroundRows,
        });
        expect(header.artBaked ?? false).toBe(painted.cols === cols && painted.rows === rows);
    };

    const GRIDS = ['square', 'hex'] as const;

    const SIZES = [
        ['wider', 22, 14],
        ['one column wider', 17, 14],
        ['taller', 16, 20],
        ['smaller, no wall cut off', 14, 14],
        ['smaller, a wall cut off', 10, 10],
    ] as const;

    const CASES = GRIDS.flatMap((grid) => SIZES.map((size) => [grid, ...size] as const));

    it.each(CASES)('%s, %s: the save bakes it anew', async (gridType, _name, cols, rows) => {
        const server = bakedMap({ gridType });

        const editor = openEditor(server);

        expect(editor.now().art.save.needsBake).toBe(false);
        resize(editor, cols, rows);
        expect(editor.now().art.save.needsBake).toBe(true);
        await editor.save();

        expect(server.state.header).toMatchObject({ cols, rows, artBaked: true });
        expect(server.state.header.background).toMatch(/picture-1/);
        expectTrueInBattle(server);
        expect(editor.now().art.save.needsBake).toBe(false);
        expect(editor.dirty()).toEqual(CLEAN);
        expect(notices).toEqual([]);
    });

    it.each(CASES)('%s, %s: a failed bake leaves it on its cells and is told', async (gridType, _name, cols, rows) => {
        const server = bakedMap({ gridType });

        const editor = openEditor(server);

        files.bakeFails = true;
        resize(editor, cols, rows);
        await editor.save();

        expect(notices).toEqual(['maps.editor.art.bakeFailed.too-large']);
        expect(server.state.header).toMatchObject({ cols, rows, background: OLD_PICTURE });
        expectTrueInBattle(server);
        expect(editor.now().art.save.needsBake).toBe(true);

        resize(editor, cols + 1, rows + 1);
        await editor.save();
        expectTrueInBattle(server);

        files.bakeFails = false;

        const reopened = openEditor(server);

        expect(reopened.now().art.save.needsBake).toBe(true);
        await act(async () => {
            await reopened.now().art.save.save({ bake: true });
        });
        expect(server.state.header.background).toMatch(/picture-1/);
        expectTrueInBattle(server);
        expect(reopened.now().art.save.needsBake).toBe(false);
    });

    it('a size changed and put back needs no new picture', async () => {
        const server = bakedMap();

        const editor = openEditor(server);

        resize(editor, 22, 14);
        resize(editor, 16, 14);

        expect(editor.now().art.save.needsBake).toBe(false);
        await editor.save();
        expect(server.state.header).toMatchObject({ background: OLD_PICTURE, artBaked: true });
        expectTrueInBattle(server);
    });

    it('a size changed while the art is saved is baked by the next save', async () => {
        const server = bakedMap();

        const editor = openEditor(server);

        editor.drawRoom(4, 2);

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        act(() => {
            saving = editor.now().art.save.save();
        });
        await editor.settle();
        resize(editor, 22, 14);
        release();
        await act(async () => {
            await saving;
        });

        expect(editor.now().art.save.needsBake).toBe(true);
        files.bakeFails = true;
        await editor.save();
        expectTrueInBattle(server);
        files.bakeFails = false;
        await act(async () => {
            await editor.now().art.save.save();
        });
        expect(server.state.header).toMatchObject({ cols: 22, artBaked: true });
        expectTrueInBattle(server);
    });

    it('a photo under the art keeps no scale of its own once the art is baked over it', async () => {
        const server = createFakeMapServer({
            header: { cols: 16, rows: 14, background: 'https://cdn.test/photo.webp', backgroundCols: 15.5 },
            art: rooms(),
        });

        const editor = openEditor(server);

        const release = server.hold();

        let saving: Promise<unknown> = Promise.resolve();

        editor.drawRoom(4, 2);
        act(() => {
            saving = editor.now().art.save.save();
        });
        await editor.settle();
        resize(editor, 22, 14);
        release();
        await act(async () => {
            await saving;
        });
        files.bakeFails = true;
        await editor.save();

        expect(server.state.header.background).toMatch(/picture-1/);
        expectTrueInBattle(server);
    });

    it('a map stored with a stretched picture asks for a new one as soon as it is opened', async () => {
        const server = bakedMap();

        const { backgroundCols: _cols, backgroundRows: _rows, ...stretched } = server.state.header;

        server.state.header = { ...stretched, cols: 22 };

        const editor = openEditor(server);

        expect(editor.now().art.save.needsBake).toBe(true);
        await act(async () => {
            await editor.now().art.save.save();
        });
        expect(server.state.header).toMatchObject({ cols: 22, artBaked: true });
        expectTrueInBattle(server);
    });

    it('walls stored by another tool ask for a new picture', async () => {
        const server = bakedMap();

        await server.fetch('/api/campaigns/c1/maps/m1', {
            method: 'PUT',
            body: JSON.stringify({
                name: 'Cave',
                map: server.state.header,
                walls: ['5:5:e'],
                bars: [],
                expectedVersion: server.state.version,
            }),
        });
        expect(server.state.header.artBaked).toBeUndefined();

        const editor = openEditor(server);

        expect(editor.now().art.save.needsBake).toBe(true);
    });

    it('painted terrain stays on its cells, and the painter is asked for', async () => {
        const server = bakedMap();

        server.state.header.terrainBaked = true;

        const editor = openEditor(server, { battle: { cols: 16, rows: 14 } } as TerrainScene);

        resize(editor, 22, 14);
        await editor.save();

        expect(server.state.header).toMatchObject({
            cols: 22,
            background: OLD_PICTURE,
            backgroundCols: 16,
            backgroundRows: 14,
        });
        expect(editor.now().art.terrain).toMatchObject({ resized: true, blocked: null });
    });
});
