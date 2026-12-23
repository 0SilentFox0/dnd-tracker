import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';

const ATLAS_WIDTH = 2048;

const ATLAS_MAX_HEIGHT = 4096;

export interface AtlasEntry {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    /** Natural size of the image. */
    nw: number;
    nh: number;
}

export interface StampAtlas {
    canvas: HTMLCanvasElement;
    /** By image name; an image that is not loaded or does not fit has none. */
    entries: Map<string, AtlasEntry>;
}

function sourceSize(src: TexImageSource): { w: number; h: number } {
    const s = src as { naturalWidth?: number; naturalHeight?: number; width: number; height: number };

    return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
}

/** Packs the images row by row; those used only by automatic stamps are shrunk to `miniPx`. */
export function packStampAtlas(images: Map<string, TexImageSource>, hand: ReadonlySet<string>, auto: readonly string[]): StampAtlas {
    const canvas = document.createElement('canvas');

    canvas.width = ATLAS_WIDTH;

    const entries = new Map<string, AtlasEntry>();

    const placed: { src: TexImageSource; x: number; y: number; w: number; h: number }[] = [];

    const pad = ATLAS_CARPET.atlasPad;

    let cx = 0;

    let cy = 0;

    let rowH = 0;

    for (const name of new Set([...hand, ...auto])) {
        const src = images.get(name);

        if (!src) continue;

        const nat = sourceSize(src);

        const edge = Math.max(nat.w, nat.h);

        const k = !hand.has(name) && edge > ATLAS_CARPET.miniPx ? ATLAS_CARPET.miniPx / edge : 1;

        const w = Math.max(1, Math.round(nat.w * k));

        const h = Math.max(1, Math.round(nat.h * k));

        if (cx + w + pad > ATLAS_WIDTH) {
            cx = 0;
            cy += rowH + pad;
            rowH = 0;
        }

        if (cy + h > ATLAS_MAX_HEIGHT) continue;

        placed.push({ src, x: cx, y: cy, w, h });
        entries.set(name, { u0: cx, v0: cy, u1: cx + w, v1: cy + h, nw: nat.w, nh: nat.h });
        cx += w + pad;
        rowH = Math.max(rowH, h);
    }

    canvas.height = Math.max(1, cy + rowH);

    const ctx = canvas.getContext('2d');

    if (ctx) {
        ctx.imageSmoothingQuality = 'high';

        for (const p of placed) ctx.drawImage(p.src as CanvasImageSource, p.x, p.y, p.w, p.h);
    }

    return { canvas, entries };
}
