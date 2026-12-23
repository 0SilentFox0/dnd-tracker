import { createHash } from 'node:crypto';
import { vi } from 'vitest';

// enough to see any visible change, coarse enough to survive a platform's last-digit float differences
const num = (v: number) => String(Math.round(v * 1e6) / 1e6 || 0);

class Gradient {
    stops: string[] = [];

    constructor(readonly kind: string) {}

    addColorStop(at: number, color: string) {
        this.stops.push(`${num(at)}=${color}`);
    }
}

const contentOf = new WeakMap<HTMLCanvasElement, () => string>();

const digest = (lines: string[]) =>
    createHash('md5').update(lines.join('\n')).digest('hex').slice(0, 10);

function text(v: unknown): string {
    if (typeof v === 'number') return num(v);

    if (v instanceof Gradient) return `${v.kind}[${v.stops.join()}]`;

    if (v instanceof HTMLCanvasElement)
        return `canvas ${v.width}x${v.height} ${contentOf.get(v)?.() ?? 'blank'}`;

    if (Array.isArray(v)) return `[${v.map(text).join()}]`;

    if (v && typeof v === 'object')
        return `{${Object.entries(v)
            .map(([k, x]) => `${k}:${text(x)}`)
            .join()}}`;

    return String(v);
}

const RESULTS: Record<string, (args: unknown[]) => unknown> = {
    createLinearGradient: (args) => new Gradient(`linear${text(args)}`),
    createRadialGradient: (args) => new Gradient(`radial${text(args)}`),
    createConicGradient: (args) => new Gradient(`conic${text(args)}`),
    measureText: ([s]) => ({ width: String(s).length * 6 }),
};

const INITIAL = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineWidth: 1,
    shadowBlur: 0,
};

/** A 2D context that writes every call and assignment to `lines`; save/restore keep the state readable. */
function tracingContext(canvas: HTMLCanvasElement, lines: string[]) {
    let state: Record<string, unknown> = { ...INITIAL };

    const stack: Record<string, unknown>[] = [];

    return new Proxy({} as Record<string, unknown>, {
        get(_, key) {
            if (key === 'canvas') return canvas;

            if (typeof key !== 'string') return undefined;

            if (key in state) return state[key];

            return (...args: unknown[]) => {
                lines.push(`${key}(${args.map(text).join()})`);

                if (key === 'save') stack.push({ ...state });

                if (key === 'restore') state = stack.pop() ?? state;

                return RESULTS[key]?.(args);
            };
        },
        set(_, key, value) {
            state[String(key)] = value;
            lines.push(`${String(key)}=${text(value)}`);

            return true;
        },
    });
}

export interface FxGolden {
    calls: number;
    /** One hash per window of frames; a window that differs is the step that changed. */
    steps: string[];
}

/** Records what an effect emits: canvas calls and assignments, WAAPI animations and the DOM after each frame. */
export function traceFx() {
    const lines: string[] = [];

    const golden: FxGolden = { calls: 0, steps: [] };

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        function (this: HTMLCanvasElement) {
            // the stage's canvas is in the page and writes to the common log; a sprite keeps its own, read when it is drawn
            const own = this.isConnected ? lines : [];

            if (own !== lines) contentOf.set(this, () => digest(own));

            return tracingContext(this, own) as never;
        }
    );

    return {
        animated(el: Element, keyframes: unknown, opts: unknown) {
            const at =
                el.getAttribute('data-fx-participant') ??
                `${el.tagName}.${el.className}`;

            lines.push(`animate ${at} ${text(keyframes)} ${text(opts)}`);
        },
        dom() {
            lines.push(document.body.innerHTML);
        },
        /** Ends a window. */
        cut() {
            golden.calls += lines.length;
            golden.steps.push(digest(lines));
            lines.length = 0;
        },
        golden,
    };
}

/** mulberry32 */
export function seedRandom(seed: number) {
    let a = seed;

    vi.spyOn(Math, 'random').mockImplementation(() => {
        a = (a + 0x6d2b79f5) | 0;

        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    });
}
