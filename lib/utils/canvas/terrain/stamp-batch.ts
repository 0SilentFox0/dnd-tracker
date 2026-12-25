import { type StampImage, stampImage } from '@/lib/constants/terrain';
import { atlasTable, STAMP_HUE } from '@/lib/constants/terrain/atlas';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { atlasToneOf, SEA_STAMP_CATEGORIES } from '@/lib/constants/terrain/world-channels';
import { containSize } from '@/lib/utils/canvas/map-art/paint-stamps';
import { type AutoColumns, NO_AUTO_STAMPS } from '@/lib/utils/canvas/terrain/auto-columns';
import { type AutoRows, createAutoRows } from '@/lib/utils/canvas/terrain/auto-rows';
import { STAMP_STRIDE, type StampRow, writeRow } from '@/lib/utils/canvas/terrain/instance-row';
import { type AtlasChange, type AtlasEntry, createStampAtlas, type StampAtlas } from '@/lib/utils/canvas/terrain/stamp-atlas';
import { stampGradeOn } from '@/lib/utils/canvas/terrain/stamp-draw';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { downStamp } from '@/lib/utils/terrain/stamp-box';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import { DESERT_LEVEL, DESERT_MOUNT, desertMountOf, isMountSymbol, isSettlementSymbol, isTreeSymbol, SETTLEMENT_GRADE, SNOW_LEVEL, snowTreeOf } from '@/lib/utils/terrain/world/painted-pick';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

export const isSeaStamp = (t: string) => (SEA_STAMP_CATEGORIES as readonly string[]).includes(t);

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

interface Item extends StampRow {
    name: string;
    /** Smaller lies lower; objects taken over from map art keep the order of the scene, under everything painted. */
    order: number;
}

const NO_TINT = [0, 0, 0] as const;

/** What one batch leaves for the next: a map changes stamp by stamp, the rest is the same. */
export interface StampCache {
    atlas: StampAtlas;
    /** Stamps never change in place, so each is looked up once while scene and ground stay as `key` says. */
    hand: { key: string; of: WeakMap<TerrainStamp, HandStamp> };
    auto: { of: AutoColumns; rows: AutoRows };
}

export const createStampCache = (): StampCache => ({
    atlas: createStampAtlas(),
    hand: { key: '', of: new WeakMap() },
    auto: { of: NO_AUTO_STAMPS, rows: createAutoRows(NO_AUTO_STAMPS) },
});

const cellPxOf = (scene: TerrainScene) => (scene.battle ? scene.size.w / scene.battle.cols : 16);

/** Size and foot of the picture of a hand-placed stamp. */
function placeOf(scene: TerrainScene, s: TerrainStamp, { cells, contain }: StampImage, { nw, nh }: AtlasEntry): Pick<StampRow, 'x' | 'y' | 'w' | 'h'> {
    if (!cells) return { x: s.x, y: s.y, ...stampDrawSize({ w: nw, h: nh }, s.s, scene.size) };

    const cellPx = cellPxOf(scene) * s.s;

    const box = { w: cells.cols * cellPx, h: cells.rows * cellPx };

    const size = contain ? containSize(box, { width: nw, height: nh }) : box;

    return { ...downStamp(s, s.r, size.h / 2), ...size };
}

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
    const seat = stampGradeOn(scene);

    const tints = atlasTable(atlasToneOf(scene), 'stampTints');

    return hand.flatMap((known): Item | [] => {
        const { stamp: s, image, onSand } = known;

        const e = image && atlas.entries.get(image.file);

        if (!e) return [];

        if (known.item) return known.item;

        const graded = seat && !isSeaStamp(s.t);

        const sandy = graded && onSand;

        const tintOf = () => (sandy ? DESERT_MOUNT.tint : (ground.tint?.(s.x, s.y) ?? ((isMountSymbol(s.t) ? tints.mount : tints.base) as [number, number, number])));

        const gradeOf = () => (isSettlementSymbol(s.t) ? SETTLEMENT_GRADE : sandy ? DESERT_MOUNT.grade : 1);

        known.item = {
            name: image.file,
            order: image.cells ? -Infinity : s.y,
            ...placeOf(scene, s, image, e),
            r: s.r,
            f: s.f ? 1 : 0,
            tint: graded ? tintOf() : NO_TINT,
            grade: graded ? gradeOf() : 0,
            hue: graded && scene.style === 'color' && Math.abs(s.hue ?? 0) > STAMP_HUE.min ? (s.hue as number) : 0,
        };

        return known.item;
    });
}

export function buildStampBatch(
    scene: TerrainScene,
    stamps: TerrainStamp[],
    images: Map<string, TexImageSource>,
    auto: AutoColumns = NO_AUTO_STAMPS,
    ground: StampGround = {},
    cache: StampCache = createStampCache(),
): StampBatch {
    const key = handKeyOf(scene, ground);

    if (key !== cache.hand.key) cache.hand = { key, of: new WeakMap() };

    const hand = resolveStamps(scene, stamps, ground, cache.hand.of);

    if (cache.auto.of !== auto) cache.auto = { of: auto, rows: createAutoRows(auto) };

    const { atlas, auto: { rows } } = cache;

    rows.clearUnder(stampGradeOn(scene) ? stamps : [], scene);

    const change = atlas.fit(images, new Set(hand.flatMap((h) => h.image?.file ?? [])), rows.names());

    const items = handItems(scene, hand, atlas, ground).sort((a, b) => (a.order === b.order ? 0 : a.order - b.order));

    const write = (data: Float32Array, row: number, i: number) => {
        const e = atlas.entries.get(items[i].name);

        if (e) writeRow(data, row, items[i], e, atlas.size);
    };

    return { atlas, change, ...rows.merge(items, write, atlas, scene) };
}

/** Instances drawn with a contact shadow: exactly the graded (painted) ones. */
export function shadowInstanceCount(data: Float32Array): number {
    let n = 0;

    for (let i = STAMP_STRIDE - 1; i < data.length; i += STAMP_STRIDE) if (data[i] > 0) n++;

    return n;
}
