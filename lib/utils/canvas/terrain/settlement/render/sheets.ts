import { createCloseUp } from '@/lib/utils/canvas/terrain/settlement/render/close-up';
import { type MakeCanvas, MAX_EDGE, type SettlementFrame } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { LayerPainter } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import { needsSharp, visibleRectSu } from '@/lib/utils/canvas/terrain/settlement/render/sharp';
import { createTileSurface, type Sheet, type SheetView } from '@/lib/utils/canvas/terrain/settlement/render/tile-surface';
import type { Box } from '@/lib/utils/canvas/terrain/settlement/style';
import type { Settlement } from '@/types/maps/terrain';

/** How long one draw may paint; the rest follows after the page has had its turn. */
const SLICE_MS = 24;

/** The painted pictures of a settlement: the whole of it, and the visible part when that one is too coarse. */
export interface Sheets {
    mark(boxes: readonly Box[], what: 'top' | 'all'): void;
    markAll(): void;
    /** What has to be painted for this view; the close picture waits until the view rests. */
    follow(s: Settlement, k: number, frame: SettlementFrame): void;
    /** Paints for up to a slice counted from `since`, what is seen first; the best complete picture so far, null before the first one. */
    paint(s: Settlement, since: number): Sheet | null;
    readonly busy: boolean;
    dispose(): void;
}

/** Canvas px per su of the picture of the whole settlement. */
const contentScale = (s: Settlement) => Math.min(2, MAX_EDGE / Math.max(s.w, s.h));

export const wholeView = (s: Settlement): SheetView => ({ key: 'all', rect: { x: 0, y: 0, w: s.w, h: s.h }, scale: contentScale(s) });

/** The visible part at screen resolution, for zooms the whole picture is too coarse for. */
function closeView(s: Settlement, k: number, { view, w, h }: SettlementFrame): SheetView | null {
    if (!needsSharp(view, k, contentScale(s))) return null;

    const rect = visibleRectSu(view, { w, h }, k, { w: s.w, h: s.h });

    if (rect.w <= 0 || rect.h <= 0) return null;

    return { key: [view.x, view.y, view.zoom, k, w, h].join('|'), rect, scale: Math.min(view.zoom * k, MAX_EDGE / Math.max(rect.w, rect.h)) };
}

/** `onRest` tells that the close picture can be painted now. */
export function createSheets(gl: WebGL2RenderingContext, createCanvas: MakeCanvas, painter: LayerPainter, onRest: () => void): Sheets {
    const content = createTileSurface(gl, createCanvas, painter);

    const sharp = createTileSurface(gl, createCanvas, painter);

    const closeUp = createCloseUp(sharp, onRest);

    let allDirty = true;

    return {
        mark(boxes, what) {
            content.mark(boxes, what);
            sharp.mark(boxes, what);
        },
        markAll() {
            allDirty = true;
        },
        follow(s, k, frame) {
            const close = closeView(s, k, frame);

            closeUp.follow(close);

            if (!allDirty) return;

            content.start(wholeView(s));

            if (close && sharp.key !== null) sharp.start(close);

            allDirty = false;
        },
        paint(s, since) {
            const until = typeof document !== 'undefined' && document.hidden ? Infinity : since + SLICE_MS;

            let now = performance.now();

            let cost = 0;

            // the next tile is taken to cost as much as the last one
            while (now + cost < until && (sharp.step(s) || content.step(s))) {
                const done = performance.now();

                cost = done - now;
                now = done;
            }

            return sharp.shown ?? content.shown;
        },
        get busy() {
            return allDirty || content.busy || sharp.busy;
        },
        dispose() {
            closeUp.dispose();
            content.dispose();
            sharp.dispose();
        },
    };
}
