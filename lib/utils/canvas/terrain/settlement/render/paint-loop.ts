import type { SettlementFrame } from '@/lib/utils/canvas/terrain/settlement/render/frame';

interface Work {
    readonly busy: boolean;
}

interface PaintWork {
    sheets: Work;
    water: Work;
    /** Paints for up to a slice and shows the best picture so far; what is left it asks for with `goOnSoon`. */
    show(frame: SettlementFrame): void;
    /** Asks for the water of the scene as it is now. */
    askWater(): void;
}

/** Paints the view drawn last until nothing is left, and tells whoever waits for it. */
export interface PaintLoop {
    draw(frame: SettlementFrame): void;
    goOn(): void;
    goOnSoon(): void;
    /** Resolves when the view drawn last is complete. */
    painted(): Promise<void>;
    /** Resolves when no water is computed any more. */
    ready(): Promise<void>;
    dispose(): void;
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

export function createPaintLoop(gl: WebGL2RenderingContext, { sheets, water, show, askWater }: PaintWork): PaintLoop {
    let last: SettlementFrame | null = null;

    let next: ReturnType<typeof setTimeout> | null = null;

    let disposed = false;

    const ready = createWaiting(() => disposed || !water.busy);

    const complete = createWaiting(() => disposed || (!!last && !sheets.busy && !water.busy));

    /** Whoever has nothing left to wait for goes on; with `force` everybody does. */
    function release(force = false): void {
        ready.check(force);
        complete.check(force);
    }

    function redraw(): void {
        if (disposed || !last) return;

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        draw(last);
    }

    function draw(frame: SettlementFrame): void {
        last = frame;

        try {
            show(frame);
        } catch (error) {
            release(true);

            throw error;
        }

        release();
    }

    function goOn(): void {
        try {
            // also for a bake that waits while nothing is drawn: the water may have changed since it was asked for
            askWater();

            redraw();
            release();
        } catch (error) {
            // out of canvas memory: whoever waits for the picture goes on with what there is
            console.error('[terrain] painting the settlement failed', error);
            release(true);
        }
    }

    return {
        draw,
        goOn,
        goOnSoon() {
            next ??= setTimeout(() => {
                next = null;
                goOn();
            }, 0);
        },
        painted: complete.wait,
        ready() {
            if (!disposed) askWater();

            return ready.wait();
        },
        dispose() {
            disposed = true;

            if (next) clearTimeout(next);

            release();
        },
    };
}
