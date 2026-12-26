import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';

const BLOCK = 64;

/** How much of a material lies where, kept in blocks: only those that went stale are computed again, when asked for. */
export interface Coverage {
    readonly alpha: Uint8ClampedArray<ArrayBuffer>;
    /** Grows with every change of `alpha`. */
    readonly version: number;
    /** Null = everywhere. */
    touch(rect: DirtyRect | null): void;
    /** Brings the part up to date and says whether anything lies there. */
    anyIn(rect: DirtyRect): boolean;
    /** The blocks where something lies. */
    filled(): DirtyRect[];
    /** The coverage as the alpha of a canvas, up to date where `anyIn` was asked. */
    canvas(): HTMLCanvasElement;
}

export function createCoverage(w: number, h: number, createCanvas: MakeCanvas, compute: (out: Uint8ClampedArray, rect: DirtyRect) => void): Coverage {
    const cols = Math.ceil(w / BLOCK);

    const rows = Math.ceil(h / BLOCK);

    const alpha = new Uint8ClampedArray(w * h);

    const stale = new Uint8Array(cols * rows).fill(1);

    const filled = new Uint8Array(cols * rows);

    let ctx: CanvasRenderingContext2D | null = null;

    let version = 0;

    const blockOf = (i: number): DirtyRect => {
        const x0 = (i % cols) * BLOCK;

        const y0 = Math.floor(i / cols) * BLOCK;

        return { x0, y0, x1: Math.min(w, x0 + BLOCK), y1: Math.min(h, y0 + BLOCK) };
    };

    function eachBlock({ x0, y0, x1, y1 }: DirtyRect, visit: (i: number) => void): void {
        const right = Math.min(cols, Math.ceil(x1 / BLOCK));

        const bottom = Math.min(rows, Math.ceil(y1 / BLOCK));

        for (let y = Math.max(0, Math.floor(y0 / BLOCK)); y < bottom; y++)
            for (let x = Math.max(0, Math.floor(x0 / BLOCK)); x < right; x++) visit(y * cols + x);
    }

    function putBlock(c: CanvasRenderingContext2D, { x0, y0, x1, y1 }: DirtyRect): void {
        const img = c.createImageData(x1 - x0, y1 - y0);

        let i = 3;

        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, i += 4) img.data[i] = alpha[y * w + x];

        c.putImageData(img, x0, y0);
    }

    function refresh(i: number): void {
        stale[i] = 0;

        const block = blockOf(i);

        const row = (y: number) => alpha.subarray(y * w + block.x0, y * w + block.x1);

        const before: Uint8ClampedArray[] = [];

        for (let y = block.y0; y < block.y1; y++) before.push(row(y).slice());

        compute(alpha, block);

        let any = 0;

        let changed = false;

        before.forEach((old, dy) => {
            const now = row(block.y0 + dy);

            for (let x = 0; x < now.length; x++) {
                any |= now[x];
                changed ||= now[x] !== old[x];
            }
        });

        filled[i] = any ? 1 : 0;

        if (!changed) return;

        version++;

        if (ctx) putBlock(ctx, block);
    }

    return {
        alpha,
        get version() {
            return version;
        },
        touch(rect) {
            if (rect) eachBlock(rect, (i) => (stale[i] = 1));
            else stale.fill(1);
        },
        anyIn(rect) {
            let any = false;

            eachBlock(rect, (i) => {
                if (stale[i]) refresh(i);

                any ||= filled[i] === 1;
            });

            return any;
        },
        filled() {
            this.anyIn({ x0: 0, y0: 0, x1: w, y1: h });

            return Array.from(filled.keys()).filter((i) => filled[i]).map(blockOf);
        },
        canvas() {
            if (!ctx) {
                ctx = createCanvas(w, h).getContext('2d')!;

                for (let i = 0; i < filled.length; i++) if (filled[i]) putBlock(ctx, blockOf(i));
            }

            return ctx.canvas;
        },
    };
}
