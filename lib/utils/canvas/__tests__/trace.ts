import { vi } from 'vitest';

// coarse enough to survive a platform's last-digit float differences
const num = (v: number) => String(Math.round(v * 1e6) / 1e6 || 0);

/** cyrb53 fed line by line, so a digest can be read at any moment. */
class Digest {
    private a = 0xdeadbeef;

    private b = 0x41c6ce57;

    add(line: string): void {
        for (let i = 0; i < line.length; i++) {
            const c = line.charCodeAt(i);

            this.a = Math.imul(this.a ^ c, 2654435761);
            this.b = Math.imul(this.b ^ c, 1597334677);
        }

        this.a = Math.imul(this.a ^ 10, 2654435761);
    }

    read(): string {
        const h = Math.imul(this.a ^ (this.a >>> 16), 2246822507) ^ Math.imul(this.b ^ (this.b >>> 13), 3266489909);

        const g = Math.imul(this.b ^ (this.b >>> 16), 2246822507) ^ Math.imul(this.a ^ (this.a >>> 13), 3266489909);

        return (h >>> 0).toString(16).padStart(8, '0') + (g >>> 0).toString(16).padStart(8, '0');
    }
}

export const digestOf = (v: unknown): string => {
    const d = new Digest();

    d.add(text(v));

    return d.read();
};

const canvasDigests = new WeakMap<HTMLCanvasElement, Digest>();

/** A named handle: a GL object, a gradient, a pattern. */
class Handle {
    constructor(readonly id: string) {}
}

export function text(v: unknown): string {
    if (typeof v === 'number') return num(v);

    if (typeof v === 'string') return v.length > 120 ? `text ${v.length} ${digestOf(v.match(/[^]{1,100}/g))}` : v;

    if (v instanceof Handle) return v.id;

    if (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement)
        return `canvas ${v.width}x${v.height} ${canvasDigests.get(v)?.read() ?? 'blank'}`;

    if (ArrayBuffer.isView(v)) {
        const d = new Digest();

        const items = v as unknown as ArrayLike<number>;

        for (let i = 0; i < items.length; i++) d.add(num(items[i]));

        return `${v.constructor.name}(${items.length}) ${d.read()}`;
    }

    if (Array.isArray(v)) return `[${v.map(text).join()}]`;

    if (typeof v === 'function') return 'fn';

    if (v && typeof v === 'object')
        return `{${Object.entries(v)
            .map(([k, x]) => `${k}:${text(x)}`)
            .join()}}`;

    return String(v);
}

type Write = (line: string) => void;

const INITIAL = { globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, shadowBlur: 0, filter: 'none' };

const pixels = (w: number, h: number, fill: (i: number) => number) => {
    const data = new Uint8ClampedArray(Math.max(0, w * h * 4));

    for (let i = 0; i < data.length; i++) data[i] = fill(i);

    return { data, width: w, height: h };
};

const gradient = (id: string) => {
    const g = new Handle(id) as Handle & { id: string; addColorStop(at: number, color: string): void };

    g.addColorStop = (at, color) => {
        Object.assign(g, { id: `${g.id}|${num(at)}=${color}` });
    };

    return g;
};

/** A 2D context that writes every call and assignment; save/restore keep the state readable. */
export function tracing2d(canvas: unknown, write: Write): CanvasRenderingContext2D {
    let state: Record<string, unknown> = { ...INITIAL };

    const stack: Record<string, unknown>[] = [];

    const results: Record<string, (args: unknown[]) => unknown> = {
        createLinearGradient: (args) => gradient(`linear${text(args)}`),
        createRadialGradient: (args) => gradient(`radial${text(args)}`),
        createConicGradient: (args) => gradient(`conic${text(args)}`),
        createPattern: (args) => {
            const p = new Handle(`pattern${text(args)}`) as Handle & { setTransform(m: unknown): void };

            p.setTransform = (m) => write(`pattern.setTransform ${text(m)}`);

            return p;
        },
        measureText: ([s]) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 2 }),
        getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
        createImageData: ([w, h]) => pixels(w as number, h as number, () => 0),
        getImageData: ([, , w, h]) => pixels(w as number, h as number, (i) => (i * 31 + 7) & 255),
        save: () => void stack.push({ ...state }),
        restore: () => void (state = stack.pop() ?? state),
    };

    return new Proxy({} as Record<string, unknown>, {
        get(_, key) {
            if (key === 'canvas') return canvas;

            if (typeof key !== 'string') return undefined;

            if (key in state) return state[key];

            return (...args: unknown[]) => {
                write(`${key}(${args.map(text).join()})`);

                return results[key]?.(args);
            };
        },
        set(_, key, value) {
            state[String(key)] = value;
            write(`${String(key)}=${text(value)}`);

            return true;
        },
    }) as unknown as CanvasRenderingContext2D;
}

/** A WebGL2 context that writes every call; enums are their own names, objects are numbered by creation. */
export function tracingGl(write: Write): WebGL2RenderingContext {
    const counts = new Map<string, number>();

    const state = { framebuffer: null as unknown, viewport: [0, 0, 0, 0], enabled: new Set<string>() };

    const special: Record<string, (args: never[]) => unknown> = {
        getShaderParameter: () => true,
        getProgramParameter: () => true,
        isProgram: () => true,
        isContextLost: () => false,
        getExtension: ([name]) => ({ loseContext: () => write(`loseContext ${name}`) }),
        getAttribLocation: () => 0,
        getUniformLocation: ([program, name]) => new Handle(`${text(program)}.${String(name)}`),
        checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE',
        getParameter: ([name]) => ({ FRAMEBUFFER_BINDING: state.framebuffer, VIEWPORT: state.viewport })[String(name)] ?? 4096,
        isEnabled: ([cap]) => state.enabled.has(cap),
        enable: ([cap]) => void state.enabled.add(cap),
        disable: ([cap]) => void state.enabled.delete(cap),
        bindFramebuffer: ([, fb]) => void (state.framebuffer = fb),
        viewport: (args) => void (state.viewport = args),
        readPixels: (args) => {
            const out = args[6] as unknown as Uint8Array;

            for (let i = 0; i < out.length; i++) out[i] = (i * 13 + 5) & 255;
        },
    };

    return new Proxy({} as Record<string, unknown>, {
        get(_, key) {
            if (typeof key !== 'string') return undefined;

            if (/^[A-Z][A-Z0-9_]+$/.test(key)) return key;

            return (...args: unknown[]) => {
                write(`${key}(${args.map(text).join()})`);

                if (special[key]) return special[key](args as never[]);

                if (!key.startsWith('create')) return undefined;

                const kind = key.slice(6);

                counts.set(kind, (counts.get(kind) ?? 0) + 1);

                return new Handle(`${kind}#${counts.get(kind)}`);
            };
        },
    }) as unknown as WebGL2RenderingContext;
}

export interface Golden {
    calls: number;
    digest: string;
}

/** The log of one drawing, cut into steps: a step whose digest differs is the one that changed. */
export function createTrace() {
    let lines: string[] = [];

    return {
        write: ((line) => void lines.push(line)) as Write,
        /** `anyOrder`: only which calls were made matters, e.g. what is released. */
        cut(anyOrder = false): Golden {
            const digest = new Digest();

            for (const line of anyOrder ? lines.sort() : lines) digest.add(line);

            const step = { calls: lines.length, digest: digest.read() };

            lines = [];

            return step;
        },
    };
}

/** Every canvas of the page gets a tracing context; a canvas passed to a call is written as the digest of what it holds. */
export function traceCanvases(gl?: (canvas: HTMLCanvasElement) => WebGL2RenderingContext) {
    const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, kind: string) {
        if (kind === 'webgl2') return (gl?.(this) ?? null) as never;

        const digest = canvasDigests.get(this) ?? new Digest();

        const ctx = contexts.get(this) ?? tracing2d(this, (line) => digest.add(line));

        canvasDigests.set(this, digest);
        contexts.set(this, ctx);

        return ctx as never;
    });
}
