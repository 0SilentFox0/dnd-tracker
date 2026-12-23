import { createTexture, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { createShadowCache } from '@/lib/utils/canvas/terrain/settlement/filter';
import { type MakeCanvas, MAX_EDGE, type SettlementFrame, type SettlementView, type SuRect } from '@/lib/utils/canvas/terrain/settlement/frame';
import type { LayerPainter } from '@/lib/utils/canvas/terrain/settlement/layer-painter';
import { SHARP_DELAY_MS, visibleRectSu } from '@/lib/utils/canvas/terrain/settlement/sharp';
import type { Settlement } from '@/types/terrain';

export interface SharpWindow {
    readonly texture: WebGLTexture;
    /** The painted rectangle, when it was painted for this very view. */
    rectAt(key: string): SuRect | null;
    /** Calls `onRest` once the view has rested for `SHARP_DELAY_MS`. */
    schedule(key: string): void;
    render(s: Settlement, k: number, frame: SettlementFrame, baseVersion: number): void;
    clear(): void;
    dispose(): void;
}

export const viewKey = (v: SettlementView) => `${v.x}|${v.y}|${v.zoom}`;

/** The visible part repainted at screen resolution, for zooms the content texture is too coarse for. */
export function createSharpWindow(
    gl: WebGL2RenderingContext,
    createCanvas: MakeCanvas,
    painter: LayerPainter,
    onRest: (key: string) => void
): SharpWindow {
    const texture = createTexture(gl);

    const shadows = createShadowCache(createCanvas);

    // kept across renders: fresh full-size canvases cost ~0.4 s of GPU allocation each time
    let layers: { base: HTMLCanvasElement; top: HTMLCanvasElement } | null = null;

    let baseKey = '';

    let win: { key: string; rect: SuRect } | null = null;

    let timer: ReturnType<typeof setTimeout> | null = null;

    let timerKey = '';

    let disposed = false;

    function freeLayers(): void {
        if (!layers) return;

        layers.base.width = 0;
        layers.top.width = 0;
    }

    function layersOf(w: number, h: number): { base: HTMLCanvasElement; top: HTMLCanvasElement } {
        if (layers && layers.base.width === w && layers.base.height === h) return layers;

        freeLayers();
        layers = { base: createCanvas(w, h), top: createCanvas(w, h) };
        baseKey = '';

        return layers;
    }

    return {
        texture,
        rectAt: (key) => (win?.key === key ? win.rect : null),
        schedule(key) {
            if (timer && timerKey === key) return;

            if (timer) clearTimeout(timer);

            timerKey = key;
            timer = setTimeout(() => {
                timer = null;

                if (!disposed) onRest(key);
            }, SHARP_DELAY_MS);
        },
        render(s, k, { view, w, h }, baseVersion) {
            const rect = visibleRectSu(view, { w, h }, k, { w: s.w, h: s.h });

            if (rect.w <= 0 || rect.h <= 0) return;

            const scale = Math.min(view.zoom * k, MAX_EDGE / Math.max(rect.w, rect.h));

            const { base, top } = layersOf(Math.max(1, Math.ceil(rect.w * scale)), Math.max(1, Math.ceil(rect.h * scale)));

            const key = viewKey(view);

            const nextBaseKey = `${key}|${baseVersion}|${scale}`;

            painter.paint(s, { base, top, scale, origin: [rect.x, rect.y], shadows: shadows.get }, nextBaseKey !== baseKey);
            baseKey = nextBaseKey;
            uploadImage(gl, texture, top, { premultiply: true });
            win = { key, rect };
        },
        clear() {
            win = null;
        },
        dispose() {
            disposed = true;

            if (timer) clearTimeout(timer);

            gl.deleteTexture(texture);
            shadows.dispose();
            freeLayers();
        },
    };
}
