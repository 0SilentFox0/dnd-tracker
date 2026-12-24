/**
 * A 2D canvas that remembers in cells of 16 px what was drawn over them: every call is folded into the cells its box
 * covers. Two canvases with the same cells were drawn by the same calls in the same order wherever a call can be seen.
 */
export const CELL = 16;

type M = [number, number, number, number, number, number];

type Rect = [number, number, number, number];

interface State {
    m: M;
    clip: Rect;
    style: Record<string, unknown>;
    dash: string;
}

interface Pattern {
    id: string;
    m: string;
}

const EVERYWHERE: Rect = [-Infinity, -Infinity, Infinity, Infinity];

const STYLE = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over', filter: 'none', font: '10px', textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px', imageSmoothingQuality: 'low', imageSmoothingEnabled: true, shadowBlur: 0, shadowColor: '', miterLimit: 10, lineDashOffset: 0,
};

const mix = (h: number, v: number): number => {
    const x = Math.imul(h ^ v, 2654435761);

    return (x ^ (x >>> 15)) >>> 0;
};

function hashText(text: string): number {
    let h = 2166136261;

    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);

    return h >>> 0;
}

const mul = (a: M, b: M): M => [
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

const at = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

const cross = (a: Rect, b: Rect): Rect => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];

const grow = (r: Rect, d: number): Rect => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];

function boxOf(pts: [number, number][]): Rect {
    let [x0, y0, x1, y1]: Rect = [Infinity, Infinity, -Infinity, -Infinity];

    for (const [x, y] of pts) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
    }

    return [x0, y0, x1, y1];
}

export class CellCanvas {
    cells = new Uint32Array(0);

    /** The pixels themselves, on a canvas filled with `putImageData`. */
    raw: Uint32Array | null = null;

    ownerDocument = { createElement: () => new CellCanvas(0, 0) };

    private w = 0;

    private h = 0;

    private ctx: unknown = null;

    constructor(w: number, h: number) {
        this.w = w;
        this.h = h;
        this.reset();
    }

    get width(): number {
        return this.w;
    }

    set width(v: number) {
        this.w = v;
        this.reset();
    }

    get height(): number {
        return this.h;
    }

    set height(v: number) {
        this.h = v;
        this.reset();
    }

    get cols(): number {
        return Math.ceil(this.w / CELL);
    }

    get rows(): number {
        return Math.ceil(this.h / CELL);
    }

    private reset(): void {
        this.cells = new Uint32Array(this.cols * this.rows);
        this.raw = null;
    }

    getContext(): CanvasRenderingContext2D {
        this.ctx ??= context(this);

        return this.ctx as CanvasRenderingContext2D;
    }

    /** Visits the cells a box in px covers. */
    each(rect: Rect, visit: (i: number, cx: number, cy: number) => void): void {
        const [x0, y0, x1, y1] = cross(rect, [0, 0, this.w, this.h]);

        if (!(x1 > x0 && y1 > y0)) return;

        for (let y = Math.floor(y0 / CELL); y < Math.min(this.rows, Math.ceil(y1 / CELL)); y++)
            for (let x = Math.floor(x0 / CELL); x < Math.min(this.cols, Math.ceil(x1 / CELL)); x++) visit(y * this.cols + x, x, y);
    }

    /** What lies under the box, 0 when nothing does. */
    read(rect: Rect): number {
        const { raw } = this;

        let h = 0;

        if (!raw) {
            this.each(rect, (i) => {
                if (this.cells[i]) h = mix(mix(h, i), this.cells[i]);
            });

            return h;
        }

        const [x0, y0, x1, y1] = cross(rect, [0, 0, this.w, this.h]);

        for (let y = Math.floor(y0); y < y1; y++)
            for (let x = Math.floor(x0); x < x1; x++) {
                const v = raw[y * this.w + x];

                if (v) h = mix(mix(h, y * this.w + x), v);
            }

        return h;
    }
}

function context(canvas: CellCanvas): unknown {
    let s: State = { m: [1, 0, 0, 1, 0, 0], clip: EVERYWHERE, style: { ...STYLE }, dash: '' };

    const stack: State[] = [];

    // a stroke covers its parts one by one: those far away may be left out of the path
    let parts: { pts: [number, number][]; shape: number }[] = [];

    const pathBox = () => boxOf(parts.flatMap((q) => q.pts));

    const styleText = (key: string): string => {
        const v = s.style[key] as { text?: () => string } | string | number;

        return typeof v === 'object' ? (v.text?.() ?? '') : String(v);
    };

    const stateHash = (keys: string[]) => hashText(keys.map(styleText).join('|') + s.dash + s.m.join());

    function put(rect: Rect, h: number): void {
        canvas.each(cross(rect, s.clip), (i) => (canvas.cells[i] = mix(canvas.cells[i], h)));
    }

    const PAINT = ['globalAlpha', 'globalCompositeOperation', 'filter'];

    const scaleOf = () => Math.sqrt(Math.abs(s.m[0] * s.m[3] - s.m[1] * s.m[2]));

    const corners = (x: number, y: number, w: number, h: number) => [at(s.m, x, y), at(s.m, x + w, y), at(s.m, x + w, y + h), at(s.m, x, y + h)];

    function add(name: string, args: unknown[], pts: [number, number][]): void {
        if (name === 'move' || parts.length === 0) parts.push({ pts: [], shape: 0 });

        const part = parts[parts.length - 1];

        part.shape = mix(part.shape, hashText(name + args.join() + s.m.join()));
        part.pts.push(...pts);
    }

    const fill = () => put(pathBox(), mix(parts.reduce((h, q) => mix(h, q.shape), 0), stateHash([...PAINT, 'fillStyle'])));

    const strokeBox = (box: Rect) => grow(box, (Number(s.style.lineWidth) / 2) * scaleOf());

    const STROKE = [...PAINT, 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'];

    function round(cx: number, cy: number, rx: number, ry: number, rot = 0): [number, number][] {
        const n = 16;

        // the corners of a polygon around the ellipse
        const k = 1 / Math.cos(Math.PI / n);

        return Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;

            const x = Math.cos(a) * rx * k;

            const y = Math.sin(a) * ry * k;

            return at(s.m, cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot));
        });
    }

    function drawImage(img: { id?: string; width: number; height: number } | CellCanvas, dx: number, dy: number, dw = img.width, dh = img.height): void {
        const box = cross(boxOf(corners(dx, dy, dw, dh)), s.clip);

        if (s.style.globalCompositeOperation === 'copy') {
            if (!(img instanceof CellCanvas) || dx || dy || img.width !== canvas.width || img.height !== canvas.height || s.m.join() !== '1,0,0,1,0,0' || s.clip !== EVERYWHERE)
                throw new Error('cell canvas: only a whole canvas is copied');

            canvas.cells = img.cells.slice();

            return;
        }

        const own = hashText([dx, dy, dw, dh].join() + s.m.join());

        const state = mix(own, stateHash([...PAINT, 'imageSmoothingQuality']));

        if (!(img instanceof CellCanvas)) return put(box, mix(state, hashText(img.id ?? 'image')));

        const blur = Number(/blur\((.*)px\)/.exec(String(s.style.filter))?.[1] ?? 0) * 3;

        const keep = String(s.style.globalCompositeOperation).endsWith('-in');

        const kx = (s.m[0] * dw) / img.width;

        const ky = (s.m[3] * dh) / img.height;

        const [ox, oy] = at(s.m, dx, dy);

        // the scaling mixes in a few px around a point
        const reach = kx === 1 && ky === 1 ? blur : blur + 2 * Math.max(1, 1 / kx);

        canvas.each(box, (i, cx, cy) => {
            const [x, y] = [cx * CELL, cy * CELL];

            const under = img.read(grow([(x - ox) / kx, (y - oy) / ky, (x + CELL - ox) / kx, (y + CELL - oy) / ky], reach));

            if (under) canvas.cells[i] = mix(canvas.cells[i], mix(state, under));
            else if (keep) canvas.cells[i] = 0;
        });
    }

    const gradient = (...args: number[]) => {
        const stops: string[] = [];

        return { addColorStop: (o: number, c: string) => stops.push(`${o}${c}`), text: () => `gradient ${args.join()} ${stops.join()}` };
    };

    const text = (name: string) => (value: string, x: number, y: number) => {
        const size = Number(/([\d.]+)px/.exec(String(s.style.font))?.[1] ?? 10);

        const w = value.length * size;

        put(boxOf(corners(x - w / 2, y - size, w, size * 1.4)), mix(hashText(name + value + x + y), stateHash([...PAINT, 'fillStyle', 'strokeStyle', 'font'])));
    };

    const api: Record<string, unknown> = {
        canvas,
        save: () => void stack.push({ ...s, style: { ...s.style } }),
        restore: () => void (s = stack.pop() ?? s),
        setTransform: (...a: unknown[]) => {
            const [m] = a;

            s.m = a.length === 6 ? (a as M) : (['a', 'b', 'c', 'd', 'e', 'f'].map((k) => (m as Record<string, number>)[k]) as M);
        },
        getTransform: () => ({ a: s.m[0], b: s.m[1], c: s.m[2], d: s.m[3], e: s.m[4], f: s.m[5] }),
        translate: (x: number, y: number) => void (s.m = mul(s.m, [1, 0, 0, 1, x, y])),
        scale: (x: number, y: number) => void (s.m = mul(s.m, [x, 0, 0, y, 0, 0])),
        rotate: (a: number) => void (s.m = mul(s.m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])),
        setLineDash: (d: number[]) => void (s.dash = d.join()),
        beginPath: () => void (parts = []),
        closePath: () => add('close', [], []),
        moveTo: (x: number, y: number) => add('move', [x, y], [at(s.m, x, y)]),
        lineTo: (x: number, y: number) => add('line', [x, y], [at(s.m, x, y)]),
        quadraticCurveTo: (a: number, b: number, x: number, y: number) => add('quad', [a, b, x, y], [at(s.m, a, b), at(s.m, x, y)]),
        bezierCurveTo: (...a: number[]) => add('bezier', a, [at(s.m, a[0], a[1]), at(s.m, a[2], a[3]), at(s.m, a[4], a[5])]),
        arc: (x: number, y: number, r: number, ...rest: number[]) => add('arc', [x, y, r, ...rest], round(x, y, r, r)),
        ellipse: (x: number, y: number, rx: number, ry: number, rot: number, ...rest: number[]) => add('ellipse', [x, y, rx, ry, rot, ...rest], round(x, y, rx, ry, rot)),
        rect: (x: number, y: number, w: number, h: number) => add('rect', [x, y, w, h], corners(x, y, w, h)),
        roundRect: (x: number, y: number, w: number, h: number, r: number) => add('roundRect', [x, y, w, h, r], corners(x, y, w, h)),
        clip: () => void (s.clip = cross(s.clip, pathBox())),
        fill,
        stroke: () => {
            const state = stateHash(STROKE);

            for (const q of parts) if (q.pts.length > 0) put(strokeBox(boxOf(q.pts)), mix(q.shape, state));
        },
        fillRect: (x: number, y: number, w: number, h: number) => put(boxOf(corners(x, y, w, h)), mix(hashText(`rect${[x, y, w, h].join()}`), stateHash([...PAINT, 'fillStyle']))),
        strokeRect: (x: number, y: number, w: number, h: number) => put(strokeBox(boxOf(corners(x, y, w, h))), mix(hashText(`stroke${[x, y, w, h].join()}`), stateHash(STROKE))),
        clearRect: (x: number, y: number, w: number, h: number) => {
            const box = boxOf(corners(x, y, w, h));

            const whole = cross(box, s.clip);

            const own = hashText(`clear${[x, y, w, h].join()}`);

            canvas.each(whole, (i, cx, cy) => {
                const covered = whole[0] <= cx * CELL && whole[1] <= cy * CELL && whole[2] >= Math.min(canvas.width, (cx + 1) * CELL) && whole[3] >= Math.min(canvas.height, (cy + 1) * CELL);

                canvas.cells[i] = covered && s.clip === EVERYWHERE ? 0 : mix(canvas.cells[i], own);
            });
        },
        drawImage,
        fillText: text('fillText'),
        strokeText: text('strokeText'),
        measureText: (value: string) => ({ width: value.length * 10 }),
        createPattern: (img: { id?: string }) => {
            const p: Pattern = { id: img.id ?? 'canvas', m: '' };

            return { setTransform: (m: DOMMatrix2DInit) => void (p.m = JSON.stringify(m)), text: () => `pattern ${p.id} ${p.m}` };
        },
        createLinearGradient: gradient,
        createRadialGradient: gradient,
        createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: ({ data, width, height }: ImageData, x: number, y: number) => {
            canvas.raw ??= new Uint32Array(canvas.width * canvas.height);

            for (let i = 0; i < width * height; i++) {
                const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);

                canvas.raw[(y + Math.floor(i / width)) * canvas.width + x + (i % width)] = a ? ((r << 16) ^ (g << 8) ^ b ^ (a << 24)) >>> 0 : 0;
            }
        },
    };

    return new Proxy(api, {
        get: (t, key: string) => (key in t ? t[key] : s.style[key]),
        set(_t, key: string, value) {
            if (!(key in STYLE)) throw new Error(`cell canvas: no ${key}`);

            s.style[key] = value;

            return true;
        },
    });
}

export const cellCanvas = (w: number, h: number): HTMLCanvasElement => new CellCanvas(w, h) as unknown as HTMLCanvasElement;

export const cellImage = (id: string): TexImageSource => ({ id, width: 64, height: 64 }) as unknown as TexImageSource;
