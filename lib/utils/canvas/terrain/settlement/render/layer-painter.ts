import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import type { SettlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { paintBase, type PaintBaseOpts } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { createSettlementSprites, type SettlementSprites } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import { type Box, type PaintCtx, STY, type StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { buildSettlementTextures, type SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import type { Settlement, StampLook } from '@/types/maps/terrain';

export type PaintedGround = Pick<SettlementGround, 'paint' | 'cut'>;

export interface LayerTarget {
    base: HTMLCanvasElement;
    top: HTMLCanvasElement;
    /** Canvas px per su. */
    scale: number;
    /** The su point in the corner of the canvases. */
    origin: [number, number];
    /** What the canvases show; absent = the whole settlement. */
    area?: Box;
    shadows?: PaintCtx['shadows'];
    bare?: PaintBaseOpts['bare'];
}

export interface LayerPainter {
    readonly images: Map<string, CanvasImageSource>;
    readonly st: StyleKey;
    readonly look: StampLook;
    /** Returns the keys whose image is new. */
    setImages(next: Map<string, TexImageSource>): string[];
    setStyle(st: StyleKey, look: StampLook): void;
    /** False when the labels are the same. */
    setLabels(next: { north: string }): boolean;
    /** Null = nothing is painted on the ground. */
    setGround(next: PaintedGround | null): void;
    buildTextures(): void;
    paint(s: Settlement, target: LayerTarget, withBase: boolean): void;
}

/** Paints a settlement on two 2D canvases: the ground, and the ground with everything that stands on it. */
export function createLayerPainter(createCanvas: MakeCanvas): LayerPainter {
    const images = new Map<string, CanvasImageSource>();

    let st: StyleKey = 'c';

    let look: StampLook = 'schematic';

    let tex: SettlementTextures | null = null;

    let sprites: { st: StyleKey; value: SettlementSprites } | null = null;

    let labels: { north: string } | undefined;

    let ground: PaintedGround | null = null;

    let noise: { key: string; canvas: HTMLCanvasElement } | null = null;

    const noiseOf = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => {
        if (noise?.key !== key) noise = { key, canvas: make() };

        return noise.canvas;
    };

    const spritesFor = () => {
        if (sprites?.st !== st) sprites = { st, value: createSettlementSprites(images, STAMP_CATALOG[st === 'c' ? 'color' : 'ink']) };

        return sprites.value;
    };

    const ctxFor = (c: CanvasRenderingContext2D, { area, shadows }: LayerTarget): PaintCtx => ({
        c,
        st,
        S: STY[st],
        tex: tex!,
        createCanvas,
        labels,
        shadows,
        area,
        noise: noiseOf,
    });

    function paintGround(s: Settlement, target: LayerTarget): void {
        const { base, scale, origin, area } = target;

        const c = base.getContext('2d')!;

        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, base.width, base.height);
        c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
        paintBase(ctxFor(c, target), s, { ground: (g) => ground?.paint(g, area), cut: (g) => ground?.cut(g, area), look, bare: target.bare });
    }

    return {
        images,
        get st() {
            return st;
        },
        get look() {
            return look;
        },
        setImages(next) {
            const fresh = [...next].filter(([key, value]) => images.get(key) !== value);

            for (const [key, value] of fresh) images.set(key, value as CanvasImageSource);

            if (fresh.length > 0) sprites = null;

            return fresh.map(([key]) => key);
        },
        setStyle(nextSt, nextLook) {
            st = nextSt;
            look = nextLook;
        },
        setLabels(next) {
            if (labels?.north === next.north) return false;

            labels = next;

            return true;
        },
        setGround(next) {
            ground = next;
        },
        buildTextures() {
            tex = buildSettlementTextures(images, createCanvas(1, 1).getContext('2d')!, createCanvas);
        },
        paint(s, target, withBase) {
            if (withBase) paintGround(s, target);

            const { base, top, scale, origin } = target;

            const p = ctxFor(top.getContext('2d')!, target);

            if (look === 'painted') paintTopPainted(p, s, base, scale, origin, spritesFor());
            else paintTop(p, s, base, scale, origin);
        },
    };
}
