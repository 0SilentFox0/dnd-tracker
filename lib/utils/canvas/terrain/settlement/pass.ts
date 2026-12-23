import { SETTLEMENT_TEXTURES, settlementLookOf } from '@/lib/constants/terrain/settlement';
import { createProgram, type Program, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { baseChanged, waterChanged } from '@/lib/utils/canvas/terrain/settlement/changes';
import { createComposite } from '@/lib/utils/canvas/terrain/settlement/composite';
import { createContentLayer } from '@/lib/utils/canvas/terrain/settlement/content-layer';
import { type MakeCanvas, type SettlementFrame, type SettlementView, type SuRect } from '@/lib/utils/canvas/terrain/settlement/frame';
import { createLayerPainter } from '@/lib/utils/canvas/terrain/settlement/layer-painter';
import { needsSharp } from '@/lib/utils/canvas/terrain/settlement/sharp';
import { createSharpWindow, viewKey } from '@/lib/utils/canvas/terrain/settlement/sharp-window';
import { styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { captureTopAlpha, type TopAlpha } from '@/lib/utils/canvas/terrain/settlement/top-alpha';
import { createWaterLayer, type PaintedWater } from '@/lib/utils/canvas/terrain/settlement/water-layer';
import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water-shader';
import { emptySettlement, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, TerrainScene } from '@/types/terrain';

export type { SettlementView };

export interface SettlementPass {
    setScene(scene: TerrainScene, images: Map<string, TexImageSource>): void;
    setLabels(labels: { north: string }): void;
    /** `settled: false` (mid-stroke) repaints the ground but leaves the painted water field untouched. */
    setGround(paint: ((c: CanvasRenderingContext2D) => void) | null, waterExtra?: PaintedWater, opts?: { cut?: (c: CanvasRenderingContext2D) => void; settled?: boolean }): void;
    draw(args: SettlementFrame): void;
    renderFull(w: number, h: number, time: number): void;
    /** Alpha of the top layer from the last `renderFull`, downsampled to the anim-mask size. */
    topAlpha(): TopAlpha | null;
    readonly animated: boolean;
    dispose(): void;
}

const defaultCanvas: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

/** A location scene without a settlement is drawn as an empty one, the same object until the scene is another. */
function createSettlementOf(): (scene: TerrainScene) => Settlement {
    let empty: { key: string; value: Settlement } | null = null;

    return (scene) => {
        if (scene.settlement) return scene.settlement;

        const key = `${scene.size.w}x${scene.size.h}:${scene.seed}`;

        if (empty?.key !== key) empty = { key, value: emptySettlement(settlementSize('medium', scene.size), String(scene.seed)) };

        return empty.value;
    };
}

export function createSettlementPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, createCanvas: MakeCanvas = defaultCanvas): SettlementPass | null {
    let waterProg: Program;

    let compProg: Program;

    try {
        waterProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_WATER_FS);
        compProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_COMPOSITE_FS);
    } catch {
        return null;
    }

    const painter = createLayerPainter(createCanvas);

    const water = createWaterLayer(gl, waterProg);

    const content = createContentLayer(gl, createCanvas, painter);

    const sharp = createSharpWindow(gl, createCanvas, painter, (key) => {
        if (!last || !s || viewKey(last.view) !== key) return;

        sharp.render(s, k(), last, content.baseVersion);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        draw(last);
    });

    const composite = createComposite(gl, compProg);

    const settlementOf = createSettlementOf();

    let scene: TerrainScene | null = null;

    let s: Settlement | null = null;

    let last: SettlementFrame | null = null;

    let topAlpha: TopAlpha | null = null;

    const k = () => (scene && s ? scene.size.w / s.w : 1);

    function repaint(what: 'top' | 'all' | 'textures'): void {
        content.invalidate(what);
        sharp.clear();
    }

    function clearFrame(a: SettlementFrame): void {
        gl.viewport(0, 0, a.w, a.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function drawFrame(a: SettlementFrame, texture: WebGLTexture, rect: SuRect): void {
        if (!s) return;

        clearFrame(a);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(triVao);
        water.draw(a, s, k(), painter.st);
        composite.draw(a, s, k(), painter.st, texture, rect);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function draw(a: SettlementFrame): void {
        last = a;

        if (!s) return clearFrame(a);

        content.update(s);
        water.update(s, painter.images);

        if (needsSharp(a.view, k(), content.res)) {
            const key = viewKey(a.view);

            const rect = sharp.rectAt(key);

            if (rect) return drawFrame(a, sharp.texture, rect);

            sharp.schedule(key);
        }

        drawFrame(a, content.texture, { x: 0, y: 0, w: s.w, h: s.h });
    }

    function renderFull(w: number, h: number, time: number): void {
        if (!s || !scene) return;

        content.prepare(s);
        water.update(s, painter.images);

        const base = createCanvas(w, h);

        const top = createCanvas(w, h);

        painter.paint(s, { base, top, scale: w / s.w, origin: [0, 0] }, true);
        uploadImage(gl, sharp.texture, top, { premultiply: true });
        topAlpha = captureTopAlpha(top, createCanvas);
        base.width = 0;
        top.width = 0;
        drawFrame({ w, h, view: { x: 0, y: 0, zoom: w / scene.size.w }, time }, sharp.texture, { x: 0, y: 0, w: s.w, h: s.h });
        // the texture of the window now holds the whole map
        sharp.clear();
    }

    function setScene(next: TerrainScene, images: Map<string, TexImageSource>): void {
        const fresh = painter.setImages(images);

        if (fresh.includes(SETTLEMENT_TEXTURES.sea)) water.invalidateSea();

        if (fresh.length > 0) repaint('textures');

        const nextS = settlementOf(next);

        const st = styleKey(next.style);

        const look = st === 'c' ? settlementLookOf(next) : 'schematic';

        if (!s || st !== painter.st || nextS.biome !== s.biome || look !== painter.look) {
            repaint('textures');
            water.invalidate();
        } else if (nextS !== s) {
            repaint(baseChanged(s, nextS) ? 'all' : 'top');

            if (waterChanged(s, nextS)) water.invalidate();
        }

        painter.setStyle(st, look);
        s = nextS;
        scene = next;
    }

    return {
        setScene,
        setLabels(next) {
            if (painter.setLabels(next)) repaint('top');
        },
        setGround(paint, waterExtra, opts) {
            painter.setGround(paint, opts?.cut);
            repaint('all');

            if (opts?.settled !== false) water.setPainted(waterExtra);
        },
        draw,
        renderFull,
        topAlpha: () => topAlpha,
        get animated() {
            return !!s && water.presentIn(s);
        },
        dispose() {
            water.dispose();
            content.dispose();
            sharp.dispose();
            gl.deleteProgram(waterProg.program);
            gl.deleteProgram(compProg.program);
        },
    };
}
