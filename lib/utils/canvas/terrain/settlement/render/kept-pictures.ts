import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/render/frame';

/** What a canvas looked like at one point of its painting. */
export interface KeptPicture {
    /** Puts the kept picture on the canvas; false when there is none. */
    restore(c: CanvasRenderingContext2D): boolean;
    keep(c: CanvasRenderingContext2D): void;
}

export interface KeptPictures<K extends object> {
    of(owner: K): KeptPicture;
    forget(owner: K): void;
    dispose(): void;
}

function copy(from: HTMLCanvasElement, to: CanvasRenderingContext2D): void {
    to.save();
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.globalCompositeOperation = 'copy';
    to.drawImage(from, 0, 0);
    to.restore();
}

/** Keeps a picture from the second time on, what is painted once needs none; only the `limit` owners that used theirs last have one. */
export function createKeptPictures<K extends object>(createCanvas: MakeCanvas, limit: number): KeptPictures<K> {
    // in the order of their last use
    const kept = new Map<K, HTMLCanvasElement>();

    const spare: HTMLCanvasElement[] = [];

    let painted = new WeakSet<K>();

    function take({ width, height }: HTMLCanvasElement): HTMLCanvasElement {
        if (spare.length === 0 && kept.size >= limit) forget(kept.keys().next().value!);

        return spare.pop() ?? createCanvas(width, height);
    }

    function forget(owner: K): void {
        const canvas = kept.get(owner);

        if (canvas) spare.push(canvas);

        kept.delete(owner);
    }

    return {
        of: (owner) => ({
            restore(c) {
                const canvas = kept.get(owner);

                if (!canvas) return false;

                kept.delete(owner);
                kept.set(owner, canvas);
                copy(canvas, c);

                return true;
            },
            keep(c) {
                if (!painted.has(owner)) return void painted.add(owner);

                const canvas = take(c.canvas);

                copy(c.canvas, canvas.getContext('2d')!);
                kept.set(owner, canvas);
            },
        }),
        forget,
        dispose() {
            for (const canvas of [...kept.values(), ...spare]) canvas.width = 0;

            kept.clear();
            spare.length = 0;
            painted = new WeakSet();
        },
    };
}
