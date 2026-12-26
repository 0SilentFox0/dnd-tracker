import { createTexture } from '@/lib/utils/canvas/gl';
import { meets } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { createShadowCache } from '@/lib/utils/canvas/terrain/settlement/filter';
import type { MakeCanvas, SuRect } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import { createKeptPictures } from '@/lib/utils/canvas/terrain/settlement/render/kept-pictures';
import type { LayerPainter } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import type { Box, StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { Pt, Settlement } from '@/types/maps/terrain';

/** Canvas px; a small edit repaints one to four of these. */
export const TILE = 512;

/** Tiles whose bare ground is kept for the next stroke: 1 MB each. */
const BARE_TILES = 12;

/** Bounds end at the last px an item covers; its soft edge may take one more. */
const SOFT_EDGE_PX = 1;

export interface SheetView {
    /** Tells a caller which view the picture is of. */
    key: string;
    /** The part of the settlement shown. */
    rect: SuRect;
    /** Canvas px per su. */
    scale: number;
}

export interface Sheet extends SheetView {
    texture: WebGLTexture;
    /** The style it was painted in. */
    st: StyleKey;
}

interface Tile {
    /** Px in the texture. */
    x: number;
    y: number;
    w: number;
    h: number;
    area: Box;
    /** The ground stays: most edits change only what stands on it. */
    base: HTMLCanvasElement | null;
    dirty: 'no' | 'top' | 'all';
}

interface Draft extends Sheet {
    tiles: Tile[];
    left: number;
    next: number;
}

export interface TileSurface {
    /** The last complete picture; it stays while the next one is painted. */
    readonly shown: Sheet | null;
    /** The view of the picture that is painted or shown last. */
    readonly key: string | null;
    readonly busy: boolean;
    /** Everything has to be painted anew, or another part has to be shown. */
    start(view: SheetView): void;
    mark(boxes: readonly Box[], what: 'top' | 'all'): void;
    /** Paints one tile; false when there is nothing left. */
    step(s: Settlement): boolean;
    clear(): void;
    dispose(): void;
}

function tilesOf({ rect, scale }: SheetView, w: number, h: number): Tile[] {
    const tiles: Tile[] = [];

    for (let y = 0; y < h; y += TILE) {
        for (let x = 0; x < w; x += TILE) {
            const x0 = rect.x + x / scale;

            const y0 = rect.y + y / scale;

            const area: Box = [x0, y0, x0 + TILE / scale, y0 + TILE / scale];

            tiles.push({ x, y, w: Math.min(TILE, w - x), h: Math.min(TILE, h - y), area, base: null, dirty: 'all' });
        }
    }

    return tiles;
}

/** The tiles under the boxes have to be painted anew. */
function markTiles(d: Draft, boxes: readonly Box[], what: 'top' | 'all'): void {
    if (boxes.length === 0) return;

    const edge = SOFT_EDGE_PX / d.scale;

    const wide = boxes.map(([x0, y0, x1, y1]): Box => [x0 - edge, y0 - edge, x1 + edge, y1 + edge]);

    for (const t of d.tiles) {
        if (t.dirty === 'all' || !wide.some((box) => meets(box, t.area))) continue;

        if (t.dirty === 'no') d.left++;

        if (t.dirty === 'no' || what === 'all') t.dirty = what;
    }
}

/** A part of the settlement in one texture. It is painted tile by tile, each always the same way: what an edit left alone need not be painted again. */
export function createTileSurface(gl: WebGL2RenderingContext, createCanvas: MakeCanvas, painter: LayerPainter): TileSurface {
    const shadows = createShadowCache(createCanvas);

    const bare = createKeptPictures<Tile>(createCanvas, BARE_TILES);

    // fresh canvases cost GPU memory allocations: those of a dropped picture are used again
    const pool: HTMLCanvasElement[] = [];

    let top: HTMLCanvasElement | null = null;

    let front: Draft | null = null;

    let back: Draft | null = null;

    function drop(d: Draft | null): null {
        if (d) {
            for (const t of d.tiles) {
                if (t.base) pool.push(t.base);

                bare.forget(t);
            }

            gl.deleteTexture(d.texture);
        }

        return null;
    }

    function start(view: SheetView): void {
        drop(back);

        const w = Math.max(1, Math.ceil(view.rect.w * view.scale));

        const h = Math.max(1, Math.ceil(view.rect.h * view.scale));

        const texture = createTexture(gl);

        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

        const tiles = tilesOf(view, w, h);

        back = { ...view, texture, st: painter.st, tiles, left: tiles.length, next: 0 };
    }

    function paint(d: Draft, t: Tile, s: Settlement): void {
        const withBase = t.dirty === 'all';

        t.base ??= pool.pop() ?? createCanvas(TILE, TILE);
        top ??= createCanvas(TILE, TILE);

        const origin: Pt = [t.area[0], t.area[1]];

        painter.paint(s, { base: t.base, top, scale: d.scale, origin, area: t.area, shadows: shadows.get, bare: bare.of(t) }, withBase);
        gl.bindTexture(gl.TEXTURE_2D, d.texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, t.x, t.y, t.w, t.h, gl.RGBA, gl.UNSIGNED_BYTE, top);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        t.dirty = 'no';
        d.left--;
    }

    function clear(): void {
        front = drop(front);
        back = drop(back);
    }

    return {
        get shown() {
            return front;
        },
        get key() {
            return (back ?? front)?.key ?? null;
        },
        get busy() {
            return !!(back ?? front)?.left;
        },
        start,
        mark(boxes, what) {
            const d = back ?? front;

            if (d) markTiles(d, boxes, what);
        },
        step(s) {
            const d = back ?? front;

            if (!d?.left) return false;

            // goes round, so that a brush held over the first tiles does not keep the last ones waiting
            while (d.tiles[d.next].dirty === 'no') d.next = (d.next + 1) % d.tiles.length;

            paint(d, d.tiles[d.next], s);
            d.next = (d.next + 1) % d.tiles.length;

            if (back && !back.left) {
                drop(front);
                front = back;
                back = null;
            }

            return true;
        },
        clear,
        dispose() {
            clear();
            shadows.dispose();
            bare.dispose();

            for (const canvas of [...pool, ...(top ? [top] : [])]) canvas.width = 0;

            pool.length = 0;
            top = null;
        },
    };
}
