export interface Rec {
    calls: { name: string; args: unknown[] }[];
    sets: { prop: string; value: unknown }[];
    ctx: CanvasRenderingContext2D;
    hash: () => string;
}

const grad = () => ({ addColorStop() {} });

const fnv = (s: string, h = 2166136261) => {
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);

    return h >>> 0;
};

export function mockCtx(w = 100, h = 100, withFilter = true): Rec {
    const calls: Rec['calls'] = [];

    const sets: Rec['sets'] = [];

    let acc = 2166136261;

    const canvas = { width: w, height: h };

    const store: Record<string, unknown> = { canvas };

    if (withFilter) store.filter = 'none';

    const ctx = new Proxy(store, {
        get(t, prop: string) {
            if (prop in t) return t[prop];

            if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
                return (...args: unknown[]) => {
                    calls.push({ name: prop, args });

                    return grad();
                };
            }

            if (prop === 'measureText') {
                return (text: string) => {
                    calls.push({ name: prop, args: [text] });

                    return { width: text.length * 10 };
                };
            }

            if (prop === 'createPattern') {
                return (...args: unknown[]) => {
                    calls.push({ name: prop, args });

                    return { setTransform() {} };
                };
            }

            if (prop === 'getImageData' || prop === 'createImageData') {
                return (...args: unknown[]) => {
                    calls.push({ name: prop, args });

                    const [a, b, c, d] = args as number[];

                    const iw = prop === 'createImageData' ? a : c;

                    const ih = prop === 'createImageData' ? b : d;

                    return { data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih };
                };
            }

            return (...args: unknown[]) => {
                calls.push({ name: prop, args });
                acc = fnv(prop + JSON.stringify(args), acc);
            };
        },
        set(t, prop: string, value) {
            sets.push({ prop, value });
            acc = fnv(`${prop}=${String(value)}`, acc);
            t[prop] = value;

            return true;
        },
    }) as unknown as CanvasRenderingContext2D;

    return { calls, sets, ctx, hash: () => String(acc) };
}

export function mockFactory() {
    const made: Rec[] = [];

    const createCanvas = (w: number, h: number) => {
        const rec = mockCtx(w, h);

        made.push(rec);

        return {
            width: w,
            height: h,
            getContext: () => rec.ctx,
            ownerDocument: { createElement: () => ({ width: 0, height: 0, getContext: () => rec.ctx }) },
        } as unknown as HTMLCanvasElement;
    };

    return { createCanvas, made };
}
