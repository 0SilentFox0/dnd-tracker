// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMapEditorSession } from '../useMapEditorSession';
import { createFakeMapServer, type FakeMapServer } from './fake-map-server';

import { ConfirmContext } from '@/lib/hooks/common/confirm-context';
import { emptyScene } from '@/lib/utils/battle/map-art';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { BattleMapFull } from '@/types/battle-map';

const files = vi.hoisted(() => ({ kept: new Set<string>(), count: 0 }));

vi.mock('@/lib/api/battle-map-background', () => ({
    uploadBattleMapBackground: async () => {
        const url = `https://cdn.test/picture-${++files.count}.webp`;

        files.kept.add(url);

        return url;
    },
    discardBattleMapBackground: async (_campaignId: string, url: string) => {
        files.kept.delete(url);
    },
}));
vi.mock('@/lib/utils/canvas/map-art/bake', async (orig) => ({
    ...(await orig<object>()),
    bakeScene: async () => ({ blob: new Blob(['x']), cellPx: 64, width: 1, height: 1, ms: 1 }),
}));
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

    return true;
});

function openEditor(server: FakeMapServer) {
    vi.stubGlobal('fetch', server.fetch);

    const client = new QueryClient({
        defaultOptions: { queries: { staleTime: 60_000, retry: false } },
    });

    const input = {
        campaignId: 'c1',
        source: server.full() as BattleMapFull,
        data: { tiles: server.tiles(), art: server.state.art },
        terrain: { scene: null, openPainter: () => undefined },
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
