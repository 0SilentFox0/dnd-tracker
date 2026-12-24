import { ROOF_FALLBACK, ROOFS } from '@/lib/constants/terrain/settlement';
import { canvasFilterSupported, colorAdjust } from '@/lib/utils/canvas/terrain/settlement/filter';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/style';
import type { RoofKind } from '@/types/terrain';

export type { SettlementTextures };

const ADJ: Partial<Record<RoofKind, [number, number]>> = {
    slate: [0.4, 1.1],
    lead: [0.7, 1],
    terracotta: [0.85, 1],
    moss: [0.8, 1],
};

const hexRgb = (h: string): [number, number, number] => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
];

const sizeOf = (im: CanvasImageSource) => ({
    w: (im as { width: number }).width,
    h: (im as { height: number }).height,
});

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

const defaultMake: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

/** A pattern of an image element is decoded again for every canvas it is used on (~40 ms); one of a canvas is not. */
export function asCanvas(im: CanvasImageSource, make: MakeCanvas): HTMLCanvasElement {
    const { w, h } = sizeOf(im);

    const copy = make(w, h);

    copy.getContext('2d')!.drawImage(im, 0, 0);

    return copy;
}

function adjusted(im: CanvasImageSource, adj: [number, number], make: MakeCanvas): HTMLCanvasElement {
    const { w, h } = sizeOf(im);

    const ac = make(w, h);

    const ax = ac.getContext('2d')!;

    if (canvasFilterSupported(ax)) {
        ax.filter = `saturate(${adj[0]}) brightness(${adj[1]})`;
        ax.drawImage(im, 0, 0);

        return ac;
    }

    ax.drawImage(im, 0, 0);

    const id = ax.getImageData(0, 0, w, h);

    colorAdjust(id.data, adj[0], adj[1]);
    ax.putImageData(id, 0, 0);

    return ac;
}

export function buildSettlementTextures(
    images: Map<string, CanvasImageSource>,
    ctx: CanvasRenderingContext2D,
    make: MakeCanvas = defaultMake
): SettlementTextures {
    const out: SettlementTextures = { biome: {}, pat: {}, avg: {} as SettlementTextures['avg'], roofSrc: {} };

    for (const b of ['savanna-grass-1', 'jungle-floor-2'] as const) {
        const im = images.get(b);

        if (im) out.biome[b] = asCanvas(im, make);
    }

    for (const k of ROOFS) {
        const im = images.get(`roof-${k}`);

        if (!im) {
            out.pat[k] = null;
            out.avg[k] = hexRgb(ROOF_FALLBACK[k]);

            continue;
        }

        const adj = ADJ[k];

        const src = adj ? adjusted(im, adj, make) : asCanvas(im, make);

        out.roofSrc[k] = src;
        out.pat[k] = ctx.createPattern(src, 'repeat');

        const c1 = make(1, 1);

        const x = c1.getContext('2d')!;

        x.drawImage(src, 0, 0, 1, 1);

        const d = x.getImageData(0, 0, 1, 1).data;

        out.avg[k] = [d[0], d[1], d[2]];
    }

    return out;
}
