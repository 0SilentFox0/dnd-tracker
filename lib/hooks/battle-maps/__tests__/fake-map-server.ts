import { isDeepStrictEqual } from 'node:util';

import { battleMapSaveSchema, battleMapTilePatchSchema } from '@/lib/schemas/maps/battle-maps';
import { mapArtSaveSchema } from '@/lib/schemas/maps/map-art';
import { bakedBackgroundSpan } from '@/lib/utils/battle/map-art/bake-size';
import { composeArtSave } from '@/lib/utils/battle/map-art/compose';
import { deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import { withStoredPicture } from '@/lib/utils/battle/map-art/stored-picture';
import { CHUNK_SIDE, chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import type { BattleMapFull, MapArtRecord, MapArtScene } from '@/types/maps/battle-map';

type Header = BattleMapFull['map'];

type Answer = 'given' | 'lost' | 'refused' | 'never-arrived';

const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

const same = (a: unknown, b: unknown) => isDeepStrictEqual(plain(a), plain(b));

const PATCH_KEYS = [
    'doors',
    'blocked',
    'sightBlocked',
    'background',
    'backgroundCols',
    'backgroundRows',
    'gridOffset',
    'artBaked',
    'lights',
    'ambientLight',
] as const;

export const NO_ART: MapArtRecord = {
    scene: null,
    sceneVersion: 0,
    bakedSceneVersion: null,
    bakedUrl: null,
    bakedAt: null,
};

/** One map stored the way the real services store it: the same versions, conflicts and repeats. */
export function createFakeMapServer(
    seed: { header?: Partial<Header>; version?: number; art?: MapArtScene; bakedUrl?: string } = {}
) {
    const plainHeader = {
        cols: 20,
        rows: 20,
        gridType: 'square',
        background: null,
        opacity: 0.5,
        ...seed.header,
    } as Header;

    const baked = seed.bakedUrl
        ? { ...bakedBackgroundSpan(plainHeader), background: seed.bakedUrl, artBaked: true as const }
        : {};

    const drawn = deriveMechanics(seed.art ?? emptyScene(), plainHeader);

    const state = {
        name: 'Cave',
        version: seed.version ?? 5,
        header: { ...plainHeader, ...baked } as Header,
        walls: drawn.walls,
        bars: drawn.bars,
        art: (seed.art
            ? {
                  scene: seed.art,
                  sceneVersion: 3,
                  bakedSceneVersion: seed.bakedUrl ? 3 : null,
                  bakedUrl: seed.bakedUrl ?? null,
                  bakedAt: null,
              }
            : NO_ART) as MapArtRecord,
        tiles: {} as Record<string, string>,
        saveId: undefined as string | undefined,
    };

    const log: string[] = [];

    let answers: Answer[] = [];

    let gate: Promise<void> | null = null;

    const conflict = () => ({ status: 409, body: { error: 'errors.battleMapConflict' } });

    const bump = (saveId?: string) => {
        state.version++;
        state.saveId = saveId;
    };

    const brief = () => ({
        id: 'm1',
        name: state.name,
        cols: state.header.cols,
        rows: state.header.rows,
        version: state.version,
        updatedAt: '',
        thumb: null,
    });

    const isRepeat = (saveId?: string) => !!saveId && saveId === state.saveId;

    const storeMap = (input: ReturnType<typeof battleMapSaveSchema.parse>, artBaked?: boolean) => {
        if (input.expectedVersion !== state.version && !isRepeat((input as { saveId?: string }).saveId))
            return false;

        const { expectedName } = input;

        if (expectedName !== undefined && expectedName !== state.name && input.name !== state.name) return false;

        const next = withStoredPicture(
            input,
            { header: state.header, edges: () => ({ walls: state.walls, bars: state.bars }) },
            { artBaked }
        ).map as Header;

        const unchanged =
            same(next, state.header) && same(input.walls, state.walls) && same(input.bars, state.bars);

        state.name = input.name;

        if (unchanged) return true;

        Object.assign(state, { header: next, walls: input.walls, bars: input.bars });
        bump((input as { saveId?: string }).saveId);

        return true;
    };

    const putMap = (body: unknown) =>
        storeMap(battleMapSaveSchema.parse(body)) ? { status: 200, body: brief() } : conflict();

    const putArt = (body: unknown) => {
        const input = mapArtSaveSchema.parse(body);

        const { art } = state;

        const changed = !art.scene || !same(art.scene, input.scene);

        const repeated = !changed && art.sceneVersion === input.expectedSceneVersion + 1;

        if (input.expectedSceneVersion !== art.sceneVersion && !repeated) return conflict();

        const sceneVersion = art.sceneVersion + (changed ? 1 : 0);

        const stale = !input.bakedUrl && art.bakedSceneVersion !== sceneVersion;

        const save = battleMapSaveSchema.parse(composeArtSave(input));

        if (!storeMap(save, input.bakedUrl ? true : stale ? false : undefined)) return conflict();

        state.art = {
            ...art,
            scene: input.scene,
            sceneVersion,
            ...(input.bakedUrl && { bakedSceneVersion: sceneVersion, bakedUrl: input.bakedUrl }),
        };

        const patch = Object.fromEntries(PATCH_KEYS.map((key) => [key, state.header[key]]));

        return {
            status: 200,
            body: { brief: brief(), art: state.art, patch: { ...patch, walls: state.walls, bars: state.bars } },
        };
    };

    const deleteArt = (query: URLSearchParams) => {
        if (
            Number(query.get('expectedVersion')) !== state.version ||
            Number(query.get('expectedSceneVersion')) !== state.art.sceneVersion
        )
            return conflict();

        state.art = NO_ART;

        const { artBaked, sightBlocked, ...rest } = state.header;

        if (artBaked || sightBlocked) {
            state.header = rest;
            bump();
        }

        return { status: 200, body: { success: true, version: state.version } };
    };

    const putTiles = (body: unknown) => {
        const input = battleMapTilePatchSchema.parse(body);

        if (input.expectedVersion !== state.version)
            return isRepeat((input as { saveId?: string }).saveId)
                ? { status: 200, body: { version: state.version } }
                : conflict();

        const outside = input.patches.some(
            ({ cx, cy }) => cx * CHUNK_SIDE >= state.header.cols || cy * CHUNK_SIDE >= state.header.rows
        );

        if (outside) return { status: 400, body: { error: 'errors.invalidBody' } };

        for (const { cx, cy, data } of input.patches)
            if (data === null) delete state.tiles[chunkKey(cx, cy)];
            else state.tiles[chunkKey(cx, cy)] = data;

        bump((input as { saveId?: string }).saveId);

        return { status: 200, body: { version: state.version } };
    };

    const full = () => ({ ...brief(), map: state.header, walls: state.walls, bars: state.bars });

    const tiles = () => ({
        version: state.version,
        chunks: Object.keys(state.tiles).length ? { objects: { ...state.tiles } } : {},
    });

    const handle = (method: string, url: URL, body: unknown): { status: number; body: unknown } => {
        const path = url.pathname.split('/maps')[1];

        if (method === 'GET') {
            if (path === '/m1') return { status: 200, body: full() };

            if (path === '/m1/art') return { status: 200, body: state.art };

            if (path === '/m1/tiles') return { status: 200, body: tiles() };

            return { status: 200, body: [] };
        }

        if (method === 'DELETE') return deleteArt(url.searchParams);

        if (path === '/m1/art') return putArt(body);

        return path === '/m1/tiles' ? putTiles(body) : putMap(body);
    };

    const fetch = async (input: string, init: RequestInit = {}) => {
        const method = init.method ?? 'GET';

        const url = new URL(input, 'http://local');

        const write = method !== 'GET';

        if (write && gate) await gate;

        const answer = write ? (answers.shift() ?? 'given') : 'given';

        if (answer === 'never-arrived') throw new TypeError('Failed to fetch');

        const { status, body } =
            answer === 'refused'
                ? { status: 500, body: { error: 'errors.internal' } }
                : handle(method, url, init.body ? JSON.parse(init.body as string) : null);

        if (write) log.push(`${method} ${url.pathname.split('/maps')[1]} ${status}`);

        if (answer === 'lost') throw new TypeError('Failed to fetch');

        return new Response(JSON.stringify(body), { status });
    };

    return {
        state,
        log,
        fetch,
        full,
        tiles,
        /** What becomes of the next writes, in order; the ones after them are answered. */
        answerNext: (...next: Answer[]) => {
            answers = next;
        },
        /** Holds every write until the returned function is called. */
        hold: () => {
            let release: () => void = () => undefined;

            gate = new Promise((resolve) => {
                release = resolve;
            });

            return () => {
                gate = null;
                release();
            };
        },
        /** A write of another tab. */
        editElsewhere: () => {
            state.header = { ...state.header, opacity: 0.9 };
            bump('another-tab');
        },
    };
}

export type FakeMapServer = ReturnType<typeof createFakeMapServer>;
