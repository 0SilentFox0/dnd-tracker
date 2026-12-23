import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/frame';
import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { createSettlementSprites, type SettlementSprites } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import { type PaintCtx, STY, type StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { buildSettlementTextures, type SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import type { Settlement, StampLook } from '@/types/terrain';

type PaintGround = (c: CanvasRenderingContext2D) => void;

export interface LayerTarget {
    base: HTMLCanvasElement;
    top: HTMLCanvasElement;
    /** Canvas px per su. */
    scale: number;
    /** The su point in the corner of the canvases. */
    origin: [number, number];
    shadows?: PaintCtx['shadows'];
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
    setGround(paint: PaintGround | null, cut: PaintGround | undefined): void;
    buildTextures(c: CanvasRenderingContext2D): void;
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

    let ground: PaintGround | undefined;

    let groundCut: PaintGround | undefined;

    const spritesFor = () => {
        if (sprites?.st !== st) sprites = { st, value: createSettlementSprites(images, STAMP_CATALOG[st === 'c' ? 'color' : 'ink']) };

        return sprites.value;
    };

    const ctxFor = (c: CanvasRenderingContext2D, shadows?: PaintCtx['shadows']): PaintCtx => ({
        c,
        st,
        S: STY[st],
        tex: tex!,
        createCanvas,
        labels,
        shadows,
    });

    function paintGround(s: Settlement, { base, scale, origin }: LayerTarget): void {
        const c = base.getContext('2d')!;

        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, base.width, base.height);
        c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
        paintBase(ctxFor(c), s, { ground, cut: groundCut, look });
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
        setGround(paint, cut) {
            ground = paint ?? undefined;
            groundCut = cut;
        },
        buildTextures(c) {
            tex = buildSettlementTextures(images, c, createCanvas);
        },
        paint(s, target, withBase) {
            if (withBase) paintGround(s, target);

            const { base, top, scale, origin, shadows } = target;

            const p = ctxFor(top.getContext('2d')!, shadows);

            if (look === 'painted') paintTopPainted(p, s, base, scale, origin, spritesFor());
            else paintTop(p, s, base, scale, origin);
        },
    };
}
