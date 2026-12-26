import { SETTLEMENT_TEXTURES, settlementLookOf } from '@/lib/constants/terrain/settlement';
import { createCanvas as defaultCanvas } from '@/lib/utils/canvas/create-canvas';
import { createProgram, type Program } from '@/lib/utils/canvas/gl';
import { isMaterialTexture } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { changesOf, labelChanges, waterChanged } from '@/lib/utils/canvas/terrain/settlement/render/changes';
import { createComposite } from '@/lib/utils/canvas/terrain/settlement/render/composite';
import type { MakeCanvas, SettlementFrame, SettlementView } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import { drawFullPicture } from '@/lib/utils/canvas/terrain/settlement/render/full-picture';
import { createLayerPainter, type PaintedGround } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import { createPaintLoop } from '@/lib/utils/canvas/terrain/settlement/render/paint-loop';
import { createScreen } from '@/lib/utils/canvas/terrain/settlement/render/screen';
import { createSheets } from '@/lib/utils/canvas/terrain/settlement/render/sheets';
import type { TopAlpha } from '@/lib/utils/canvas/terrain/settlement/render/top-alpha';
import { type Box, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { createWaterLayer } from '@/lib/utils/canvas/terrain/settlement/water/layer';
import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water/shader';
import type { PaintedWater, WaterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { emptySettlement, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { Settlement, TerrainScene } from '@/types/maps/terrain';

export type { SettlementView };

export interface SettlementBake {
    /** Alpha of the top layer from the last `renderFull` that was asked for it, downsampled to the anim-mask size. */
    topAlpha: TopAlpha | null;
    water: WaterField | null;
}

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
    renderFull(frame: { w: number; h: number; time: number }, withTopAlpha: boolean): void;
    baked(): SettlementBake;
    readonly animated: boolean;
    dispose(): void;
}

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

/** Null when one of them does not compile. */
function createPrograms(gl: WebGL2RenderingContext): { water: Program; composite: Program } | null {
    try {
        return {
            water: createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_WATER_FS),
            composite: createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_COMPOSITE_FS),
        };
    } catch {
        return null;
    }
}

export function createSettlementPass(
    gl: WebGL2RenderingContext,
    triVao: WebGLVertexArrayObject,
    worker: Pick<TerrainWorker, 'run'>,
    createCanvas: MakeCanvas = defaultCanvas
): SettlementPass | null {
    const programs = createPrograms(gl);

    if (!programs) return null;

    const painter = createLayerPainter(createCanvas);

    const water = createWaterLayer(gl, programs.water, worker, () => loop.goOn());

    const sheets = createSheets(gl, createCanvas, painter, () => loop.goOn());

    const screen = createScreen(gl, triVao, water, createComposite(gl, programs.composite));

    const settlementOf = createSettlementOf();

    let scene: TerrainScene | null = null;

    let s: Settlement | null = null;

    let topAlpha: TopAlpha | null = null;

    let texturesDirty = true;

    const loop = createPaintLoop(gl, { sheets, water, show, askWater });

    const k = () => (scene && s ? scene.size.w / s.w : 1);

    function askWater(): void {
        if (s) water.update(s, painter.images);
    }

    /** Whether there was anything to build. */
    function buildTextures(): boolean {
        if (!texturesDirty) return false;

        painter.buildTextures();
        texturesDirty = false;
        sheets.markAll();

        return true;
    }

    function show(a: SettlementFrame): void {
        if (!s) return screen.clear(a);

        const start = performance.now();

        // textures cost as much as a slice of painting; without them there is always time for a tile
        const since = buildTextures() ? () => start : () => performance.now();

        sheets.follow(s, k(), a);
        water.update(s, painter.images);

        const sheet = sheets.paint(s, since());

        if (sheet) screen.draw(a, s, k(), sheet);
        else screen.clear(a);

        if (sheets.busy) loop.goOnSoon();
    }

    function renderFull(frame: { w: number; h: number; time: number }, withTopAlpha: boolean): void {
        if (!s) return;

        buildTextures();
        water.update(s, painter.images);

        // the answer of the worker is no longer awaited, those who wait for it have to be told
        if (water.busy) loop.goOnSoon();

        water.finish(s);

        topAlpha = drawFullPicture({ gl, createCanvas, painter, screen }, s, k(), frame, withTopAlpha);
    }

    function setScene(nextScene: TerrainScene, images: Map<string, TexImageSource>): void {
        const fresh = painter.setImages(images);

        if (fresh.includes(SETTLEMENT_TEXTURES.sea)) water.invalidateSea();

        if (!fresh.every(isMaterialTexture)) texturesDirty = true;

        const nextS = settlementOf(nextScene);

        const st = styleKey(nextScene.style);

        const look = st === 'c' ? settlementLookOf(nextScene) : 'schematic';

        if (!s || st !== painter.st || nextS.biome !== s.biome || look !== painter.look) texturesDirty = true;
        else if (nextS !== s) {
            const changes = changesOf(s, nextS);

            if (changes.whole) sheets.markAll();

            sheets.mark(changes.ground, 'all');
            sheets.mark(changes.top, 'top');
        }

        if (!s || (nextS !== s && waterChanged(s, nextS))) water.invalidate();

        painter.setStyle(st, look);
        s = nextS;
        scene = nextScene;
    }

    return {
        setScene,
        setLabels(labels) {
            if (painter.setLabels(labels) && s) sheets.mark(labelChanges(s), 'top');
        },
        setGround: painter.setGround,
        touchGround(box) {
            if (box) sheets.mark([box], 'all');
            else sheets.markAll();
        },
        setPaintedWater: water.setPainted,
        draw: loop.draw,
        painted: loop.painted,
        ready: loop.ready,
        renderFull,
        baked: () => ({ topAlpha, water: water.field }),
        get animated() {
            return !!s && water.presentIn(s);
        },
        dispose() {
            loop.dispose();
            water.dispose();
            sheets.dispose();
            gl.deleteProgram(programs.water.program);
            gl.deleteProgram(programs.composite.program);
        },
    };
}
