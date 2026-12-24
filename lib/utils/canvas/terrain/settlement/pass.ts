import { SETTLEMENT_TEXTURES, settlementLookOf } from '@/lib/constants/terrain/settlement';
import { createProgram, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/gl';
import { changesOf, labelChanges, waterChanged } from '@/lib/utils/canvas/terrain/settlement/changes';
import { createComposite } from '@/lib/utils/canvas/terrain/settlement/composite';
import { type MakeCanvas, MAX_EDGE, type SettlementFrame, type SettlementView } from '@/lib/utils/canvas/terrain/settlement/frame';
import { createLayerPainter, type PaintedGround } from '@/lib/utils/canvas/terrain/settlement/layer-painter';
import { needsSharp, SHARP_DELAY_MS, visibleRectSu } from '@/lib/utils/canvas/terrain/settlement/sharp';
import { type Box, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { createTileSurface, type Sheet, type SheetView } from '@/lib/utils/canvas/terrain/settlement/tile-surface';
import { captureTopAlpha, type TopAlpha } from '@/lib/utils/canvas/terrain/settlement/top-alpha';
import { createWaterLayer } from '@/lib/utils/canvas/terrain/settlement/water-layer';
import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water-shader';
import type { PaintedWater } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import { emptySettlement, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { Settlement, TerrainScene } from '@/types/terrain';

export type { SettlementView };

/** How long one draw may paint; the rest follows after the page has had its turn. */
const SLICE_MS = 24;

export interface SettlementPass {
    setScene(scene: TerrainScene, images: Map<string, TexImageSource>): void;
    setLabels(labels: { north: string }): void;
    setGround(ground: PaintedGround): void;
    /** The painted ground is another inside the box; null = everywhere. */
    touchGround(box: Box | null): void;
    setPaintedWater(water: PaintedWater | null): void;
    /** Paints what changed for up to a slice and goes on by itself; until a whole picture is ready the last one stays. */
    draw(args: SettlementFrame): void;
    /** Resolves when the view drawn last is complete. */
    painted(): Promise<void>;
    /** Resolves when `renderFull` has nothing to wait for. */
    ready(): Promise<void>;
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

/** Promises of one condition, kept until it holds. */
function createWaiting(holds: () => boolean) {
    const waiting: (() => void)[] = [];

    return {
        wait: () => (holds() ? Promise.resolve() : new Promise<void>((resolve) => waiting.push(resolve))),
        check(force = false) {
            if (!force && !holds()) return;

            for (const resolve of waiting.splice(0)) resolve();
        },
    };
}

/** Canvas px per su of the picture of the whole settlement. */
const contentScale = (s: Settlement) => Math.min(2, MAX_EDGE / Math.max(s.w, s.h));

const wholeView = (s: Settlement): SheetView => ({ key: 'all', rect: { x: 0, y: 0, w: s.w, h: s.h }, scale: contentScale(s) });

/** The visible part at screen resolution, for zooms the whole picture is too coarse for. */
function closeView(s: Settlement, k: number, { view, w, h }: SettlementFrame): SheetView | null {
    if (!needsSharp(view, k, contentScale(s))) return null;

    const rect = visibleRectSu(view, { w, h }, k, { w: s.w, h: s.h });

    if (rect.w <= 0 || rect.h <= 0) return null;

    return { key: [view.x, view.y, view.zoom, k, w, h].join('|'), rect, scale: Math.min(view.zoom * k, MAX_EDGE / Math.max(rect.w, rect.h)) };
}

export function createSettlementPass(
    gl: WebGL2RenderingContext,
    triVao: WebGLVertexArrayObject,
    worker: Pick<TerrainWorker, 'run'>,
    createCanvas: MakeCanvas = defaultCanvas
): SettlementPass | null {
    let waterProg: Program;

    let compProg: Program;

    try {
        waterProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_WATER_FS);
        compProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_COMPOSITE_FS);
    } catch {
        return null;
    }

    const painter = createLayerPainter(createCanvas);

    const water = createWaterLayer(gl, waterProg, worker, () => {
        ready.check();
        redraw();
    });

    const content = createTileSurface(gl, createCanvas, painter);

    const sharp = createTileSurface(gl, createCanvas, painter);

    const composite = createComposite(gl, compProg);

    const settlementOf = createSettlementOf();

    let scene: TerrainScene | null = null;

    let s: Settlement | null = null;

    let last: SettlementFrame | null = null;

    let topAlpha: TopAlpha | null = null;

    let texturesDirty = true;

    let allDirty = true;

    let rest: { key: string; timer: ReturnType<typeof setTimeout> } | null = null;

    let next: ReturnType<typeof setTimeout> | null = null;

    let disposed = false;

    const ready = createWaiting(() => !water.busy);

    const complete = createWaiting(() => !!last && !allDirty && !water.busy && !content.busy && !sharp.busy);

    const k = () => (scene && s ? scene.size.w / s.w : 1);

    function mark(boxes: readonly Box[], what: 'top' | 'all'): void {
        content.mark(boxes, what);
        sharp.mark(boxes, what);
    }

    function redraw(): void {
        if (disposed || !last) return;

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        draw(last);
    }

    function clearFrame(a: SettlementFrame): void {
        gl.viewport(0, 0, a.w, a.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function drawFrame(a: SettlementFrame, { texture, rect, st }: Pick<Sheet, 'texture' | 'rect' | 'st'>): void {
        if (!s) return;

        clearFrame(a);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(triVao);
        water.draw(a, s, k(), st);
        composite.draw(a, s, k(), st, texture, rect);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function buildTextures(): void {
        if (!texturesDirty) return;

        painter.buildTextures();
        texturesDirty = false;
        allDirty = true;
    }

    /** The close picture is painted once the view has rested, and dropped as soon as it moves on. */
    function followView(close: SheetView | null): void {
        if (sharp.key !== null && sharp.key !== close?.key) sharp.clear();

        const key = close && sharp.key === null ? close.key : null;

        if (rest && rest.key !== key) {
            clearTimeout(rest.timer);
            rest = null;
        }

        if (!close || key === null || rest) return;

        const timer = setTimeout(() => {
            rest = null;
            sharp.start(close);
            redraw();
        }, SHARP_DELAY_MS);

        rest = { key, timer };
    }

    /** What is seen goes first. */
    function paintSlice(of: Settlement): void {
        const until = typeof document !== 'undefined' && document.hidden ? Infinity : performance.now() + SLICE_MS;

        while ((sharp.step(of) || content.step(of)) && performance.now() < until);
    }

    function draw(a: SettlementFrame): void {
        last = a;

        if (!s) return clearFrame(a);

        buildTextures();

        const close = closeView(s, k(), a);

        followView(close);

        if (allDirty) {
            content.start(wholeView(s));

            if (close && sharp.key !== null) sharp.start(close);

            allDirty = false;
        }

        water.update(s, painter.images);
        paintSlice(s);

        const sheet = sharp.shown ?? content.shown;

        if (sheet) drawFrame(a, sheet);
        else clearFrame(a);

        if (content.busy || sharp.busy) {
            next ??= setTimeout(() => {
                next = null;

                try {
                    redraw();
                } catch (error) {
                    // out of canvas memory: whoever waits for the picture goes on with what there is
                    console.error('[terrain] painting the settlement failed', error);
                    complete.check(true);
                }
            }, 0);
        }

        complete.check();
    }

    function renderFull(w: number, h: number, time: number): void {
        if (!s || !scene) return;

        buildTextures();
        water.update(s, painter.images);
        water.finish(s);

        const base = createCanvas(w, h);

        const top = createCanvas(w, h);

        painter.paint(s, { base, top, scale: w / s.w, origin: [0, 0] }, true);

        const texture = createTexture(gl);

        uploadImage(gl, texture, top, { premultiply: true });
        topAlpha = captureTopAlpha(top, createCanvas);
        base.width = 0;
        top.width = 0;
        drawFrame({ w, h, view: { x: 0, y: 0, zoom: w / scene.size.w }, time }, { texture, rect: { x: 0, y: 0, w: s.w, h: s.h }, st: painter.st });
        gl.deleteTexture(texture);
    }

    function setScene(nextScene: TerrainScene, images: Map<string, TexImageSource>): void {
        const fresh = painter.setImages(images);

        if (fresh.includes(SETTLEMENT_TEXTURES.sea)) water.invalidateSea();

        if (fresh.length > 0) texturesDirty = true;

        const nextS = settlementOf(nextScene);

        const st = styleKey(nextScene.style);

        const look = st === 'c' ? settlementLookOf(nextScene) : 'schematic';

        if (!s || st !== painter.st || nextS.biome !== s.biome || look !== painter.look) texturesDirty = true;
        else if (nextS !== s) {
            const changes = changesOf(s, nextS);

            allDirty ||= changes.whole;
            mark(changes.ground, 'all');
            mark(changes.top, 'top');
        }

        if (!s || (nextS !== s && waterChanged(s, nextS))) water.invalidate();

        painter.setStyle(st, look);
        s = nextS;
        scene = nextScene;
    }

    return {
        setScene,
        setLabels(labels) {
            if (painter.setLabels(labels) && s) mark(labelChanges(s), 'top');
        },
        setGround: painter.setGround,
        touchGround(box) {
            if (box) mark([box], 'all');
            else allDirty = true;
        },
        setPaintedWater: water.setPainted,
        draw,
        painted: complete.wait,
        ready() {
            if (s) water.update(s, painter.images);

            return ready.wait();
        },
        renderFull,
        topAlpha: () => topAlpha,
        get animated() {
            return !!s && water.presentIn(s);
        },
        dispose() {
            disposed = true;

            for (const timer of [rest?.timer, next]) if (timer) clearTimeout(timer);

            water.dispose();
            content.dispose();
            sharp.dispose();
            gl.deleteProgram(waterProg.program);
            gl.deleteProgram(compProg.program);
            ready.check(true);
            complete.check(true);
        },
    };
}
