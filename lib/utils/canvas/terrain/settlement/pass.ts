import { SETTLEMENT_TEXTURES, settlementLookOf } from '@/lib/constants/terrain/settlement';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { bindUnit, createProgram, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { createShadowCache } from '@/lib/utils/canvas/terrain/settlement/filter';
import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { createSettlementSprites, type SettlementSprites } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import { needsSharp, SHARP_DELAY_MS, visibleRectSu } from '@/lib/utils/canvas/terrain/settlement/sharp';
import { type PaintCtx, STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { buildSettlementTextures, type SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { captureTopAlpha, type TopAlpha } from '@/lib/utils/canvas/terrain/settlement/top-alpha';
import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water-shader';
import { hasWater, waterField } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import { emptySettlement, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, StampLook, TerrainScene } from '@/types/terrain';

export interface SettlementView {
    x: number;
    y: number;
    zoom: number;
}

export interface SettlementPass {
    setScene(scene: TerrainScene, images: Map<string, TexImageSource>): void;
    setLabels(labels: { north: string }): void;
    /** `settled: false` (mid-stroke) repaints the ground but leaves the painted water field untouched. */
    setGround(paint: ((c: CanvasRenderingContext2D) => void) | null, waterExtra?: { mask: Uint8Array; w: number; h: number }, opts?: { cut?: (c: CanvasRenderingContext2D) => void; settled?: boolean }): void;
    draw(args: { w: number; h: number; view: SettlementView; time: number }): void;
    renderFull(w: number, h: number, time: number): void;
    /** Alpha of the top layer from the last `renderFull`, downsampled to the anim-mask size. */
    topAlpha(): TopAlpha | null;
    readonly animated: boolean;
    dispose(): void;
}

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

const defaultCanvas: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

const BASE_KEYS = ['fields', 'roads', 'paths', 'yards', 'lots', 'plazas', 'greens', 'river', 'coast', 'ponds', 'cityPoly', 'castle', 'stalls'] as const;

const BASE_VALUES = ['seedKey', 'w', 'h', 'hallId', 'biome'] as const;

const WATER_KEYS = ['river', 'coast', 'ponds', 'w', 'h', 'seedKey', 'kind'] as const;

const VIGNETTE = { c: [10 / 255, 15 / 255, 5 / 255], p: [90 / 255, 60 / 255, 25 / 255] } as const;

const MAX_EDGE = 4096;

const UNIT = { m: 0, f: 1, t: 2, content: 3 } as const;

interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

const hasHall = (x: Settlement) => x.houses.some((h) => h.id === x.hallId);

const differs = (a: Settlement, b: Settlement, keys: readonly (keyof Settlement)[]) => keys.some((k) => a[k] !== b[k]);

export function createSettlementPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, createCanvas: MakeCanvas = defaultCanvas): SettlementPass | null {
    let waterProg: Program;

    let compProg: Program;

    try {
        waterProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_WATER_FS);
        compProg = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_COMPOSITE_FS);
    } catch {
        return null;
    }

    const mTex = createTexture(gl);

    const fTex = createTexture(gl);

    const seaTex = createTexture(gl, { repeat: true });

    const contentTex = createTexture(gl);

    const windowTex = createTexture(gl);

    const images = new Map<string, CanvasImageSource>();

    let scene: TerrainScene | null = null;

    let s: Settlement | null = null;

    let fallback: { key: string; value: Settlement } | null = null;

    let st: 'c' | 'p' = 'c';

    let look: StampLook = 'schematic';

    let tex: SettlementTextures | null = null;

    let texDirty = true;

    let seaDirty = true;

    let baseDirty = true;

    let topDirty = true;

    let waterDirty = true;

    let uploaded = false;

    let labels: { north: string } | undefined;

    let ground: ((c: CanvasRenderingContext2D) => void) | null = null;

    let groundCut: ((c: CanvasRenderingContext2D) => void) | null = null;

    let waterExtra: { mask: Uint8Array; w: number; h: number } | undefined;

    let water: ReturnType<typeof waterField> = null;

    let baseCv: HTMLCanvasElement | null = null;

    let topCv: HTMLCanvasElement | null = null;

    let contentRes = 2;

    let win: { key: string; rect: Rect } | null = null;

    let timer: ReturnType<typeof setTimeout> | null = null;

    let timerKey = '';

    let last: { w: number; h: number; view: SettlementView; time: number } | null = null;

    let disposed = false;

    let topAlphaOut: TopAlpha | null = null;

    const shadowCache = createShadowCache(createCanvas);

    const winShadowCache = createShadowCache(createCanvas);

    // window layers persist across sharp renders: fresh full-size canvases cost ~0.4 s of GPU allocation each time
    let winBase: HTMLCanvasElement | null = null;

    let winTop: HTMLCanvasElement | null = null;

    let baseVersion = 0;

    let winBaseKey = '';

    let spritesCache: { st: 'c' | 'p'; value: SettlementSprites } | null = null;

    const spritesFor = () => {
        if (spritesCache?.st !== st) spritesCache = { st, value: createSettlementSprites(images, STAMP_CATALOG[st === 'c' ? 'color' : 'ink']) };

        return spritesCache.value;
    };

    const k = () => (scene && s ? scene.size.w / s.w : 1);

    function ctxFor(c: CanvasRenderingContext2D, shadows?: PaintCtx['shadows']): PaintCtx {
        return { c, st, S: STY[st], tex: tex!, createCanvas, labels, shadows };
    }

    function ensureCanvases(): void {
        if (!s) return;

        contentRes = Math.min(2, MAX_EDGE / Math.max(s.w, s.h));

        const w = Math.ceil(s.w * contentRes);

        const h = Math.ceil(s.h * contentRes);

        if (baseCv && topCv && baseCv.width === w && baseCv.height === h) return;

        baseCv = createCanvas(w, h);
        topCv = createCanvas(w, h);
        baseDirty = true;
        topDirty = true;
        texDirty = true;
    }

    function ensureTextures(): void {
        if (!texDirty || !baseCv) return;

        tex = buildSettlementTextures(images, baseCv.getContext('2d')!, createCanvas);
        texDirty = false;
        baseDirty = true;
        topDirty = true;
    }

    function layers(base: HTMLCanvasElement, top: HTMLCanvasElement, scale: number, origin: [number, number], doBase: boolean, doTop: boolean): void {
        if (!s) return;

        if (doBase) {
            if (base === baseCv) baseVersion++;

            const c = base.getContext('2d')!;

            c.setTransform(1, 0, 0, 1, 0, 0);
            c.clearRect(0, 0, base.width, base.height);
            c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
            paintBase(ctxFor(c), s, { ground: ground ?? undefined, cut: groundCut ?? undefined, look });
        }

        if (!doTop) return;

        const shadows = top === topCv ? shadowCache.get : top === winTop ? winShadowCache.get : undefined;

        if (look === 'painted') paintTopPainted(ctxFor(top.getContext('2d')!, shadows), s, base, scale, origin, spritesFor());
        else paintTop(ctxFor(top.getContext('2d')!, shadows), s, base, scale, origin);
    }

    function ensureContent(): void {
        if (!s) return;

        ensureCanvases();
        ensureTextures();

        if (!baseDirty && !topDirty && uploaded) return;

        layers(baseCv!, topCv!, contentRes, [0, 0], baseDirty, true);
        baseDirty = false;
        topDirty = false;
        uploadImage(gl, contentTex, topCv!, { premultiply: true });
        uploaded = true;
    }

    function ensureWater(): void {
        if (!s) return;

        if (seaDirty) {
            const sea = images.get(SETTLEMENT_TEXTURES.sea);

            if (sea) uploadImage(gl, seaTex, sea as TexImageSource);

            seaDirty = false;
        }

        if (!waterDirty) return;

        waterDirty = false;
        water = waterField(s, waterExtra);

        if (!water) return;

        for (const [tx, data] of [[mTex, water.m], [fTex, water.flow]] as const) {
            gl.bindTexture(gl.TEXTURE_2D, tx);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, water.w, water.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        }
    }

    function drawFrame(a: { w: number; h: number; view: SettlementView; time: number }, content: WebGLTexture, rect: Rect): void {
        if (!scene || !s) return;

        gl.viewport(0, 0, a.w, a.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(triVao);

        const common = (p: Program) => {
            gl.uniform1f(p.uniform('uK'), k());
            gl.uniform3f(p.uniform('uView'), a.view.x, a.view.y, a.view.zoom);
            gl.uniform2f(p.uniform('uOut'), a.w, a.h);
            gl.uniform2f(p.uniform('uRes'), s!.w, s!.h);
        };

        if (water) {
            gl.useProgram(waterProg.program);
            common(waterProg);
            gl.uniform1f(waterProg.uniform('uTime'), a.time);
            gl.uniform1f(waterProg.uniform('uStyle'), st === 'p' ? 1 : 0);
            gl.uniform1i(waterProg.uniform('uM'), UNIT.m);
            gl.uniform1i(waterProg.uniform('uF'), UNIT.f);
            gl.uniform1i(waterProg.uniform('uT'), UNIT.t);
            bindUnit(gl, UNIT.m, mTex);
            bindUnit(gl, UNIT.f, fTex);
            bindUnit(gl, UNIT.t, seaTex);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        gl.useProgram(compProg.program);
        common(compProg);
        gl.uniform1i(compProg.uniform('uC'), UNIT.content);
        gl.uniform4f(compProg.uniform('uRect'), rect.x, rect.y, rect.w, rect.h);
        gl.uniform3fv(compProg.uniform('uVig'), VIGNETTE[st]);
        bindUnit(gl, UNIT.content, content);
        gl.uniform1f(compProg.uniform('uMode'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.uniform1f(compProg.uniform('uMode'), 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function renderWindow(view: SettlementView, w: number, h: number): void {
        if (!s) return;

        const rect = visibleRectSu(view, { w, h }, k(), { w: s.w, h: s.h });

        if (rect.w <= 0 || rect.h <= 0) return;

        const scale = Math.min(view.zoom * k(), MAX_EDGE / Math.max(rect.w, rect.h));

        const cw = Math.max(1, Math.ceil(rect.w * scale));

        const ch = Math.max(1, Math.ceil(rect.h * scale));

        if (!winBase || !winTop || winBase.width !== cw || winBase.height !== ch) {
            for (const cv of [winBase, winTop]) if (cv) cv.width = 0;

            winBase = createCanvas(cw, ch);
            winTop = createCanvas(cw, ch);
            winBaseKey = '';
        }

        const baseKey = `${viewKey(view)}|${baseVersion}|${scale}`;

        layers(winBase, winTop, scale, [rect.x, rect.y], baseKey !== winBaseKey, true);
        winBaseKey = baseKey;
        uploadImage(gl, windowTex, winTop, { premultiply: true });
        win = { key: viewKey(view), rect };
    }

    const viewKey = (v: SettlementView) => `${v.x}|${v.y}|${v.zoom}`;

    function scheduleSharp(key: string): void {
        if (timer && timerKey === key) return;

        if (timer) clearTimeout(timer);

        timerKey = key;
        timer = setTimeout(() => {
            timer = null;

            if (disposed || !last || viewKey(last.view) !== key) return;

            renderWindow(last.view, last.w, last.h);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            draw(last);
        }, SHARP_DELAY_MS);
    }

    function draw(a: { w: number; h: number; view: SettlementView; time: number }): void {
        last = a;

        if (!s || !scene) {
            gl.viewport(0, 0, a.w, a.h);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);

            return;
        }

        ensureContent();
        ensureWater();

        if (needsSharp(a.view, k(), contentRes)) {
            const key = viewKey(a.view);

            if (win?.key === key) return drawFrame(a, windowTex, win.rect);

            scheduleSharp(key);
        }

        drawFrame(a, contentTex, { x: 0, y: 0, w: s.w, h: s.h });
    }

    function renderFull(w: number, h: number, time: number): void {
        if (!s || !scene) return;

        ensureCanvases();
        ensureTextures();
        ensureWater();

        const base = createCanvas(w, h);

        const top = createCanvas(w, h);

        layers(base, top, w / s.w, [0, 0], true, true);
        uploadImage(gl, windowTex, top, { premultiply: true });
        topAlphaOut = captureTopAlpha(top, createCanvas);
        base.width = 0;
        top.width = 0;
        drawFrame({ w, h, view: { x: 0, y: 0, zoom: w / scene.size.w }, time }, windowTex, { x: 0, y: 0, w: s.w, h: s.h });
        win = null;
    }

    function setScene(next: TerrainScene, imgs: Map<string, TexImageSource>): void {
        for (const [key, value] of imgs) {
            if (images.get(key) === value) continue;

            images.set(key, value as CanvasImageSource);
            spritesCache = null;
            texDirty = true;
            seaDirty ||= key === SETTLEMENT_TEXTURES.sea;
        }

        let nextS = next.settlement;

        if (!nextS) {
            const key = `${next.size.w}x${next.size.h}:${next.seed}`;

            if (fallback?.key !== key) fallback = { key, value: emptySettlement(settlementSize('medium', next.size), String(next.seed)) };

            nextS = fallback.value;
        }

        const nextSt = styleKey(next.style);

        const nextLook = nextSt === 'c' ? settlementLookOf(next) : 'schematic';

        if (!s || nextSt !== st || nextS.biome !== s.biome || nextLook !== look) {
            baseDirty = true;
            topDirty = true;
            texDirty = true;
            waterDirty = true;
        } else if (nextS !== s) {
            if (BASE_KEYS.some((key) => s![key] !== nextS[key]) || BASE_VALUES.some((key) => s![key] !== nextS[key]) || hasHall(s) !== hasHall(nextS)) baseDirty = true;

            if (differs(s, nextS, WATER_KEYS)) waterDirty = true;

            topDirty = true;
        }

        if (texDirty) {
            baseDirty = true;
            topDirty = true;
        }

        if (baseDirty || topDirty) win = null;

        st = nextSt;
        look = nextLook;
        s = nextS;
        scene = next;
    }

    function setLabels(next: { north: string }): void {
        if (labels?.north === next.north) return;

        labels = next;
        topDirty = true;
        win = null;
    }

    function setGround(paint: ((c: CanvasRenderingContext2D) => void) | null, extra?: { mask: Uint8Array; w: number; h: number }, opts?: { cut?: (c: CanvasRenderingContext2D) => void; settled?: boolean }): void {
        ground = paint;
        groundCut = opts?.cut ?? null;
        baseDirty = true;
        topDirty = true;
        win = null;

        if (opts?.settled === false) return;

        waterExtra = extra;
        waterDirty = true;
    }

    function dispose(): void {
        disposed = true;

        if (timer) clearTimeout(timer);

        for (const t of [mTex, fTex, seaTex, contentTex, windowTex]) gl.deleteTexture(t);

        shadowCache.dispose();
        winShadowCache.dispose();

        for (const cv of [winBase, winTop]) if (cv) cv.width = 0;

        gl.deleteProgram(waterProg.program);
        gl.deleteProgram(compProg.program);
    }

    return {
        setScene,
        setLabels,
        setGround,
        draw,
        renderFull,
        topAlpha: () => topAlphaOut,
        get animated() {
            return !!s && (hasWater(s) || !!waterExtra);
        },
        dispose,
    };
}
