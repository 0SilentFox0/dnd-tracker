import { createCanvas } from '@/lib/utils/canvas/create-canvas';
import { loadImage } from '@/lib/utils/common/browser/image-decode';

const LINES = { px: 64, gap: 8 } as const;

/** As large as the tiles that are painted: a browser gives small canvases no GPU. */
const PROBE_PX = 512;

async function probe(): Promise<boolean> {
    const lines = createCanvas(LINES.px, LINES.px);

    const l = lines.getContext('2d');

    const c = createCanvas(PROBE_PX, PROBE_PX).getContext('2d');

    if (!l || !c) return false;

    for (let x = 0; x < LINES.px; x += LINES.gap) l.fillRect(x, 0, 1, LINES.px);

    const small = LINES.px / LINES.gap;

    c.drawImage(await loadImage(lines.toDataURL()), 0, 0, small, small);

    return c.getImageData(small / 2, small / 2, 1, 1).data[3] > 0;
}

let halved: Promise<boolean> | null = null;

/**
 * Whether the browser halves an image element before it draws it small, asked on the page: thin lines turn grey then, else they vanish.
 * Chrome does so on a canvas without a GPU, and never with a bitmap, which is all a worker has.
 */
export const elementsAreHalved = (): Promise<boolean> => (halved ??= probe().catch(() => false));

let halving = false;

/** Tells a worker to draw its bitmaps the way the page draws image elements. */
export function halveBitmaps(on: boolean): void {
    halving = on;
}

const isBitmap = (img: CanvasImageSource): img is ImageBitmap => typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap;

/** Gives the picture to draw `w` wide in the units of `c`. */
export function createHalves(): (img: CanvasImageSource, w: number, c: Pick<CanvasRenderingContext2D, 'getTransform'>) => CanvasImageSource {
    const known = new WeakMap<ImageBitmap, (ImageBitmap | HTMLCanvasElement)[]>();

    return (img, w, c) => {
        if (!halving || !isBitmap(img)) return img;

        const { a, b } = c.getTransform();

        const px = Math.max(1, w * Math.hypot(a, b));

        const halves = known.get(img) ?? [img];

        known.set(img, halves);

        let level = 0;

        while (img.width >> (level + 1) >= px) level++;

        for (let i = halves.length; i <= level; i++) {
            const from = halves[i - 1];

            const half = createCanvas(from.width >> 1, Math.max(1, from.height >> 1));

            half.getContext('2d')?.drawImage(from, 0, 0, half.width, half.height);
            halves.push(half);
        }

        return halves[level];
    };
}
