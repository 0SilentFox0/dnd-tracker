import { stampImage } from '@/lib/constants/terrain';
import { atlasTable, STAMP_HUE } from '@/lib/constants/terrain/atlas';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { atlasToneOf, SEA_STAMP_CATEGORIES } from '@/lib/constants/terrain/world-channels';
import { type AtlasChange, createStampAtlas, type StampAtlas } from '@/lib/utils/canvas/terrain/stamp-atlas';
import { clearAroundSymbols } from '@/lib/utils/canvas/terrain/stamp-clear';
import { stampGradeOn } from '@/lib/utils/canvas/terrain/stamp-draw';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import { DESERT_LEVEL, DESERT_MOUNT, desertMountOf, isMountSymbol, isSettlementSymbol, isTreeSymbol, SETTLEMENT_GRADE, SNOW_LEVEL, snowTreeOf } from '@/lib/utils/terrain/world/painted-pick';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

export const STAMP_STRIDE = 16;

export const isSeaStamp = (t: string) => (SEA_STAMP_CATEGORIES as readonly string[]).includes(t);

export interface AutoStampEntry {
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    /** Catalog scale (like `TerrainStamp.s`): the size follows the image, `w`/`h` are ignored. */
    k?: number;
    /** Mirrored flag of a carpet stamp. */
    f?: 0 | 1;
    /** Ground colour and grading strength (0 = none) of a painted stamp. */
    tint?: [number, number, number];
    grade?: number;
}

/** What the stamps take from the ground of a painted world; any part may be missing. */
export type StampGround = Partial<Pick<GroundSampler, 'tint' | 'snow' | 'desert' | 'version'>>;

export interface StampBatch {
    atlas: StampAtlas;
    change: AtlasChange;
    data: Float32Array;
    count: number;
}

interface HandStamp {
    stamp: TerrainStamp;
    image: ReturnType<typeof stampImage>;
    /** A mountain on the sand of a bright world. */
    onSand: boolean;
    /** Made once its picture is in the atlas. */
    item?: Item;
}

interface Item {
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
    f: number;
    tint: readonly [number, number, number];
    grade: number;
    hue: number;
}

const NO_TINT = [0, 0, 0] as const;

/** What one batch leaves for the next: a map changes stamp by stamp, the rest is the same. */
export interface StampCache {
    atlas: StampAtlas;
    /** Stamps never change in place, so each is looked up once while scene and ground stay as `key` says. */
    hand: { key: string; of: WeakMap<TerrainStamp, HandStamp> };
}

export const createStampCache = (): StampCache => ({ atlas: createStampAtlas(), hand: { key: '', of: new WeakMap() } });

const cellPxOf = (scene: TerrainScene) => (scene.battle ? scene.size.w / scene.battle.cols : 16);

const handKeyOf = (scene: TerrainScene, { version = 0 }: StampGround) =>
    [scene.style, atlasToneOf(scene), stampGradeOn(scene), scene.size.w, scene.size.h, cellPxOf(scene), version].join();

/** Hand-placed stamps keep their type, but trees on snow and mountains on sand take the drawing of their ground. */
function resolveStamps(scene: TerrainScene, stamps: TerrainStamp[], { snow, desert }: StampGround, known: WeakMap<TerrainStamp, HandStamp>): HandStamp[] {
    const { style } = scene;

    const bright = atlasToneOf(scene) === 'bright';

    const variants = (c: string) => stampVariants(style, c);

    const snowy = (s: TerrainStamp) => !!snow && snow(s.x, s.y) > SNOW_LEVEL;

    return stamps.map((s) => {
        const before = known.get(s);

        if (before) return before;

        const onSand = bright && !!desert && isMountSymbol(s.t) && desert(s.x, s.y) > DESERT_LEVEL && !snowy(s);

        const drawn = isTreeSymbol(s.t) && snowy(s) ? snowTreeOf(s, variants) : onSand ? desertMountOf(s, variants) : s;

        const resolved: HandStamp = { stamp: s, image: stampImage(style, drawn), onSand };

        known.set(s, resolved);

        return resolved;
    });
}

function handItems(scene: TerrainScene, hand: HandStamp[], atlas: StampAtlas, ground: StampGround): Item[] {
    const cellPx = cellPxOf(scene);

    const seat = stampGradeOn(scene);

    const tints = atlasTable(atlasToneOf(scene), 'stampTints');

    return hand.flatMap((known): Item | [] => {
        const { stamp: s, image, onSand } = known;

        const e = image && atlas.entries.get(image.file);

        if (!e) return [];

        if (known.item) return known.item;

        const graded = seat && !isSeaStamp(s.t);

        const sandy = graded && onSand;

        const draw = stampDrawSize({ w: e.nw, h: e.nh }, s.s, scene.size);

        const tintOf = () => (sandy ? DESERT_MOUNT.tint : (ground.tint?.(s.x, s.y) ?? ((isMountSymbol(s.t) ? tints.mount : tints.base) as [number, number, number])));

        const gradeOf = () => (isSettlementSymbol(s.t) ? SETTLEMENT_GRADE : sandy ? DESERT_MOUNT.grade : 1);

        known.item = {
            name: image.file,
            x: s.x,
            y: s.y,
            w: image.cells ? image.cells.cols * cellPx * s.s : draw.w,
            h: image.cells ? image.cells.rows * cellPx * s.s : draw.h,
            r: s.r,
            f: s.f ? 1 : 0,
            tint: graded ? tintOf() : NO_TINT,
            grade: graded ? gradeOf() : 0,
            hue: graded && scene.style === 'color' && Math.abs(s.hue ?? 0) > STAMP_HUE.min ? (s.hue as number) : 0,
        };

        return known.item;
    });
}

function autoItems(scene: TerrainScene, auto: AutoStampEntry[], atlas: StampAtlas): Item[] {
    return auto.flatMap((a): Item[] => {
        const e = atlas.entries.get(a.name);

        if (!e) return [];

        const size = a.k === undefined ? a : stampDrawSize({ w: e.nw, h: e.nh }, a.k, scene.size);

        return [{ name: a.name, x: a.x, y: a.y, w: size.w, h: size.h, r: 0, f: a.f ?? 0, tint: a.tint ?? NO_TINT, grade: a.tint ? (a.grade ?? 1) : 0, hue: 0 }];
    });
}

function instanceData(items: Item[], { size, entries }: StampAtlas): Float32Array {
    const data = new Float32Array(items.length * STAMP_STRIDE);

    items.forEach((it, i) => {
        const e = entries.get(it.name);

        if (!e) return;

        const at = i * STAMP_STRIDE;

        data[at] = it.x;
        data[at + 1] = it.y;
        data[at + 2] = it.w;
        data[at + 3] = it.h;
        data[at + 4] = it.r;
        data[at + 5] = it.f;
        data[at + 6] = it.hue;
        data[at + 8] = e.u0 / size.w;
        data[at + 9] = e.v0 / size.h;
        data[at + 10] = e.u1 / size.w;
        data[at + 11] = e.v1 / size.h;
        data.set(it.tint, at + 12);
        data[at + 15] = it.grade;
    });

    return data;
}

export function buildStampBatch(
    scene: TerrainScene,
    stamps: TerrainStamp[],
    images: Map<string, TexImageSource>,
    auto: AutoStampEntry[] = [],
    ground: StampGround = {},
    cache: StampCache = createStampCache(),
): StampBatch {
    const key = handKeyOf(scene, ground);

    if (key !== cache.hand.key) cache.hand = { key, of: new WeakMap() };

    const hand = resolveStamps(scene, stamps, ground, cache.hand.of);

    const kept = stampGradeOn(scene) ? clearAroundSymbols(auto, stamps, scene.style, scene.size) : auto;

    const { atlas } = cache;

    const change = atlas.fit(images, new Set(hand.flatMap((h) => h.image?.file ?? [])), new Set(kept.map((a) => a.name)));

    const items = [...handItems(scene, hand, atlas, ground), ...autoItems(scene, kept, atlas)].sort((a, b) => a.y - b.y);

    return { atlas, change, data: instanceData(items, atlas), count: items.length };
}

/** Instances drawn with a contact shadow: exactly the graded (painted) ones. */
export function shadowInstanceCount(data: Float32Array): number {
    let n = 0;

    for (let i = STAMP_STRIDE - 1; i < data.length; i += STAMP_STRIDE) if (data[i] > 0) n++;

    return n;
}
