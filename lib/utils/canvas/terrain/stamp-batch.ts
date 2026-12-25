import { stampImage } from '@/lib/constants/terrain';
import { ATLAS_CARPET, atlasTable, STAMP_HUE } from '@/lib/constants/terrain/atlas';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { atlasToneOf, SEA_STAMP_CATEGORIES } from '@/lib/constants/terrain/world-channels';
import { clearAroundSymbols } from '@/lib/utils/canvas/terrain/stamp-clear';
import { stampGradeOn } from '@/lib/utils/canvas/terrain/stamp-draw';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import { DESERT_LEVEL, DESERT_MOUNT, desertMountOf, isMountSymbol, isSettlementSymbol, isTreeSymbol, SETTLEMENT_GRADE, SNOW_LEVEL, snowTreeOf } from '@/lib/utils/terrain/world/painted-pick';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

export const STAMP_STRIDE = 16;

export const isSeaStamp = (t: string) => (SEA_STAMP_CATEGORIES as readonly string[]).includes(t);

const ATLAS_WIDTH = 2048;

const ATLAS_MAX_HEIGHT = 4096;

interface AtlasEntry {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    w: number;
    h: number;
    nw: number;
    nh: number;
}

function sourceSize(src: TexImageSource): { w: number; h: number } {
    const s = src as { naturalWidth?: number; naturalHeight?: number; width: number; height: number };

    return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
}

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

export interface StampBatch {
    atlas: HTMLCanvasElement;
    data: Float32Array;
    count: number;
}

interface AtlasSource {
    name: string;
    src: TexImageSource;
    w: number;
    h: number;
    hand: boolean;
}

interface PlacedSource {
    x: number;
    y: number;
    w: number;
    h: number;
    src: TexImageSource;
}

// Longest side of hand-placed images, tried in turn until everything fits; an image left out would not be drawn at all.
const HAND_CAPS = [Infinity, 192, ATLAS_CARPET.miniPx, 96] as const;

function packAtlas(sources: AtlasSource[]): { placed: PlacedSource[]; entries: Map<string, AtlasEntry>; height: number } {
    const pad = ATLAS_CARPET.atlasPad;

    const pack = (cap: number) => {
        const placed: PlacedSource[] = [];

        const entries = new Map<string, AtlasEntry>();

        let cx = 0;

        let cy = 0;

        let rowH = 0;

        for (const { name, src, w: nw, h: nh, hand } of sources) {
            const k = Math.min(1, (hand ? cap : Math.min(cap, ATLAS_CARPET.miniPx)) / Math.max(nw, nh));

            const w = Math.max(1, Math.round(nw * k));

            const h = Math.max(1, Math.round(nh * k));

            if (cx + w + pad > ATLAS_WIDTH) {
                cx = 0;
                cy += rowH + pad;
                rowH = 0;
            }

            if (cy + h > ATLAS_MAX_HEIGHT) continue;

            placed.push({ x: cx, y: cy, w, h, src });
            entries.set(name, { u0: cx, v0: cy, u1: cx + w, v1: cy + h, w, h, nw, nh });
            cx += w + pad;
            rowH = Math.max(rowH, h);
        }

        return { placed, entries, height: cy + rowH };
    };

    let packed = pack(HAND_CAPS[0]);

    for (const cap of HAND_CAPS.slice(1)) {
        if (packed.entries.size === sources.length) break;

        packed = pack(cap);
    }

    return packed;
}

export function buildStampBatch(
    scene: TerrainScene,
    stamps: TerrainStamp[],
    images: Map<string, TexImageSource>,
    auto: AutoStampEntry[] = [],
    groundTint?: (x: number, y: number) => [number, number, number] | undefined,
    snowAt?: (x: number, y: number) => number,
    desertAt?: (x: number, y: number) => number,
): StampBatch {
    const style = scene.style;

    const tone = atlasToneOf(scene);

    const desertMount = (s: TerrainStamp) =>
        tone === 'bright' && desertAt && isMountSymbol(s.t) && desertAt(s.x, s.y) > DESERT_LEVEL && !(snowAt && snowAt(s.x, s.y) > SNOW_LEVEL);

    const onSand = stamps.map(desertMount);

    const resolved = stamps.map((s, i) =>
        stampImage(
            style,
            snowAt && isTreeSymbol(s.t) && snowAt(s.x, s.y) > SNOW_LEVEL
                ? snowTreeOf(s, (c) => stampVariants(style, c))
                : onSand[i]
                  ? desertMountOf(s, (c) => stampVariants(style, c))
                  : s,
        ),
    );

    const names = resolved.map((r) => r?.file ?? null);

    const sceneSize = scene.size;

    const cellPx = scene.battle ? scene.size.w / scene.battle.cols : 16;

    const atlas = document.createElement('canvas');

    atlas.width = ATLAS_WIDTH;

    const handNames = new Set(names);

    const kept = stampGradeOn(scene) ? clearAroundSymbols(auto, stamps, style, sceneSize) : auto;

    const sources = [...new Set([...names, ...kept.map((a) => a.name)])].flatMap((name) => {
        const src = name ? images.get(name) : undefined;

        return name && src ? [{ name, src, ...sourceSize(src), hand: handNames.has(name) }] : [];
    });

    const { placed, entries, height } = packAtlas(sources);

    const atlasH = Math.max(1, height);

    atlas.height = atlasH;

    const ctx = atlas.getContext('2d');

    if (ctx) {
        ctx.imageSmoothingQuality = 'high';
        placed.forEach((p) => ctx.drawImage(p.src as CanvasImageSource, p.x, p.y, p.w, p.h));
    }

    interface Item {
        name: string;
        x: number;
        y: number;
        w: number;
        h: number;
        r: number;
        f: number;
        tint: [number, number, number];
        grade: number;
        hue: number;
    }

    const items: Item[] = [];

    const seat = stampGradeOn(scene);

    const tints = atlasTable(tone, 'stampTints');

    stamps.forEach((s, i) => {
        const name = names[i];

        const e = name ? entries.get(name) : undefined;

        if (!name || !e) return;

        const cells = resolved[i]?.cells;

        const graded = seat && !isSeaStamp(s.t);

        const dm = graded && onSand[i];

        const draw = stampDrawSize({ w: e.nw, h: e.nh }, s.s, sceneSize);

        items.push({
            name,
            x: s.x,
            y: s.y,
            w: cells ? cells.cols * cellPx * s.s : draw.w,
            h: cells ? cells.rows * cellPx * s.s : draw.h,
            r: s.r,
            f: s.f ? 1 : 0,
            tint: graded
                ? dm
                    ? ([...DESERT_MOUNT.tint] as [number, number, number])
                    : (groundTint?.(s.x, s.y) ?? ([...(isMountSymbol(s.t) ? tints.mount : tints.base)] as [number, number, number]))
                : [0, 0, 0],
            grade: graded ? (isSettlementSymbol(s.t) ? SETTLEMENT_GRADE : dm ? DESERT_MOUNT.grade : 1) : 0,
            hue: graded && style === 'color' && Math.abs(s.hue ?? 0) > STAMP_HUE.min ? (s.hue as number) : 0,
        });
    });

    kept.forEach((a) => {
        const e = entries.get(a.name);

        if (!e) return;

        const size = a.k === undefined ? a : stampDrawSize({ w: e.nw, h: e.nh }, a.k, sceneSize);

        items.push({ name: a.name, x: a.x, y: a.y, w: size.w, h: size.h, r: 0, f: a.f ?? 0, tint: a.tint ?? [0, 0, 0], grade: a.tint ? (a.grade ?? 1) : 0, hue: 0 });
    });

    items.sort((a, b) => a.y - b.y);

    const data = new Float32Array(items.length * STAMP_STRIDE);

    items.forEach((it, i) => {
        const e = entries.get(it.name);

        if (!e) return;

        data.set(
            [it.x, it.y, it.w, it.h, it.r, it.f, it.hue, 0, e.u0 / ATLAS_WIDTH, e.v0 / atlasH, e.u1 / ATLAS_WIDTH, e.v1 / atlasH, ...it.tint, it.grade],
            i * STAMP_STRIDE,
        );
    });

    return { atlas, data, count: items.length };
}
