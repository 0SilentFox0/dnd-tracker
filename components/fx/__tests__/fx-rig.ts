import { vi } from 'vitest';

export const FRAME_MS = 16;

type AnimateSpy = (
    el: Element,
    keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
    opts?: number | KeyframeAnimationOptions
) => void;

function waapiMs(opts: KeyframeAnimationOptions | number | undefined) {
    if (typeof opts === 'number') return opts;

    const duration = typeof opts?.duration === 'number' ? opts.duration : 0;

    const iterations = opts?.iterations ?? 1;

    if (!Number.isFinite(iterations))
        throw new Error('an infinite WAAPI animation never finishes');

    return (opts?.delay ?? 0) + duration * iterations + (opts?.endDelay ?? 0);
}

export function rect(x: number, y: number, w: number, h: number) {
    return {
        x,
        y,
        left: x,
        top: y,
        width: w,
        height: h,
        right: x + w,
        bottom: y + h,
        toJSON: () => ({}),
    } as DOMRect;
}

export function mountRow(x: number, y: number, w = 220, h = 60) {
    const el = document.createElement('div');

    el.dataset.fxParticipant = `p${x}-${y}`;
    el.innerHTML = '<span>Ogre</span>';
    el.getBoundingClientRect = () => rect(x, y, w, h);
    document.body.append(el);

    return el;
}

export function mountLayer(w = 1000, h = 800) {
    const layer = document.createElement('div');

    Object.defineProperty(layer, 'clientWidth', { value: w });
    Object.defineProperty(layer, 'clientHeight', { value: h });
    layer.getBoundingClientRect = () => rect(0, 0, w, h);
    document.body.append(layer);

    return layer;
}

export const centreOf = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();

    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Fake timers, a hand-cranked rAF queue and WAAPI/CSS animations that end on the virtual clock; `uninstall` in afterEach. */
export function installFxRig(onAnimate?: AnimateSpy) {
    let rafQueue: FrameRequestCallback[] = [];

    const live = new Set<FakeAnimation>();

    class FakeAnimation {
        finished: Promise<void>;
        private settle!: (ok: boolean) => void;
        private timer: ReturnType<typeof setTimeout>;

        constructor(
            ms: number,
            readonly target: Element | null = null
        ) {
            this.finished = new Promise<void>((resolve, reject) => {
                this.settle = (ok) => {
                    live.delete(this);

                    if (ok) resolve();
                    else reject(new DOMException('cancelled', 'AbortError'));
                };
            });
            this.finished.catch(() => undefined);
            this.timer = setTimeout(() => this.settle(true), ms);
            live.add(this);
        }

        cancel() {
            clearTimeout(this.timer);
            this.settle(false);
        }
    }

    vi.useFakeTimers();
    document.body.innerHTML = '';
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
        rafQueue.push(cb)
    );
    vi.stubGlobal('cancelAnimationFrame', () => {
        rafQueue = [];
    });
    Element.prototype.animate = function (keyframes, opts) {
        onAnimate?.(this, keyframes, opts);

        return new FakeAnimation(waapiMs(opts)) as unknown as Animation;
    };
    // Sprite sheets run a CSS animation for `--dur` after `animation-delay`.
    Element.prototype.getAnimations = function (this: HTMLElement) {
        const ms = parseFloat(this.style.getPropertyValue('--dur')) || 0;

        return ms
            ? [
                  new FakeAnimation(
                      ms + (parseFloat(this.style.animationDelay) || 0),
                      this
                  ) as unknown as Animation,
              ]
            : [];
    };

    return {
        live,
        pendingFrames: () => rafQueue.length,
        /** Advances the clock one 60 Hz frame: timers first, then the rAF callbacks, then the promise chains. */
        async frame() {
            const queue = rafQueue;

            rafQueue = [];
            await vi.advanceTimersByTimeAsync(FRAME_MS);
            queue.forEach((cb) => cb(performance.now()));
            await vi.advanceTimersByTimeAsync(0);
        },
        uninstall() {
            vi.useRealTimers();
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
            // happy-dom has no WAAPI: drop the fakes so the next file in a shared worker sees the real prototype
            delete (Element.prototype as Partial<Element>).animate;
            delete (Element.prototype as Partial<Element>).getAnimations;
        },
    };
}

export type FxRig = ReturnType<typeof installFxRig>;
