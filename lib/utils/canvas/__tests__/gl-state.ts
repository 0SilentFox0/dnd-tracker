import { text } from './trace';

interface Obj {
    kind: string;
    epoch: number;
    params: Record<string, string>;
    image?: string;
    vertices?: string;
}

export interface GlDraw {
    covers: boolean;
    viewport: string;
    cleared: string | null;
    blend: string | null;
    uniforms: Record<string, string>;
    /** What each sampler reads: the picture and how it is sampled. */
    samplers: Record<string, string>;
}

const COVERS = ['TRIANGLE_STRIP,0,4 -1,-1,1,-1,-1,1,1,1', 'TRIANGLES,0,3 -1,-1,3,-1,-1,3'];

/** A WebGL2 context that keeps state and writes down what each draw sees, so two ways to set the same state compare equal. */
export function statefulGl(canvas: HTMLCanvasElement, fail?: 'compile' | 'link') {
    const draws: GlDraw[] = [];

    const alive = new Set<Obj>();

    let epoch = 0;

    let lost = false;

    let unit = 0;

    let cleared: string | null = null;

    let clearColor = '';

    let viewport = `0,0,${canvas.width},${canvas.height}`;

    let premultiply = false;

    let buffer: Obj | null = null;

    let blend = '';

    const caps = new Set<string>();

    const units = new Map<number, Obj | null>();

    const uniforms = new Map<string, unknown[]>();

    const create = (kind: string) => () => {
        if (lost) return null;

        const obj: Obj = { kind, epoch, params: {} };

        alive.add(obj);

        return obj;
    };

    const remove = (obj: Obj | null) => void (obj && alive.delete(obj));

    const setUniform = (name: string | null, ...values: unknown[]) => {
        if (name && !lost) uniforms.set(name, values);
    };

    const describe = (tex: Obj | null | undefined) =>
        tex && alive.has(tex)
            ? `${tex.image} ${Object.entries(tex.params).sort().map((p) => p.join('=')).join()}`
            : 'nothing';

    const calls: Record<string, (...args: never[]) => unknown> = {
        createShader: create('shader'),
        createProgram: create('program'),
        createBuffer: create('buffer'),
        createTexture: create('texture'),
        createVertexArray: create('vertexArray'),
        deleteShader: remove,
        deleteProgram: remove,
        deleteBuffer: remove,
        deleteTexture: remove,
        deleteVertexArray: remove,
        getShaderParameter: () => !lost && fail !== 'compile',
        getProgramParameter: () => !lost && fail !== 'link',
        getUniformLocation: (_p: Obj, name: string) => (lost ? null : name),
        getAttribLocation: () => 0,
        isProgram: (p: Obj) => !lost && p.epoch === epoch && alive.has(p),
        isContextLost: () => lost,
        getExtension: () => ({ loseContext: () => void (lost = true) }),
        enable: (cap: string) => void caps.add(cap),
        disable: (cap: string) => void caps.delete(cap),
        blendFunc: (...f: string[]) => void (blend = f.join()),
        viewport: (...v: number[]) => void (viewport = v.join()),
        clearColor: (...v: number[]) => void (clearColor = v.join()),
        clear: () => void (cleared = clearColor),
        bindBuffer: (_t: string, b: Obj) => void (buffer = b),
        bufferData: (_t: string, data: Float32Array) => void (buffer && (buffer.vertices = Array.from(data).join())),
        activeTexture: (name: string | number) => void (unit = Number(String(name).replace('TEXTURE', ''))),
        bindTexture: (_t: string, tex: Obj | null) => void units.set(unit, tex),
        texParameteri: (_t: string, name: string, value: string) => {
            const tex = units.get(unit);

            if (tex) tex.params[name] = value;
        },
        pixelStorei: (_name: string, value: number) => void (premultiply = !!value),
        texImage2D: (...args: unknown[]) => {
            const tex = units.get(unit);

            if (tex) tex.image = `${text(args[args.length - 1])}${premultiply ? ' premultiplied' : ''}`;
        },
        uniform1i: setUniform,
        uniform1f: setUniform,
        uniform2f: setUniform,
        uniform3f: setUniform,
        uniform3fv: (name: string, v: Float32Array) => setUniform(name, ...Array.from(v)),
        drawArrays: (...args: unknown[]) => {
            if (lost) return;

            const seen = [...uniforms].sort(([a], [b]) => (a < b ? -1 : 1));

            const sampled = seen.filter(([, [v]]) => units.has(v as number) && samplers.has(v as number));

            draws.push({
                covers: COVERS.includes(`${args.join()} ${buffer?.vertices}`),
                viewport,
                cleared,
                blend: caps.has('BLEND') ? blend : null,
                uniforms: Object.fromEntries(seen.filter((u) => !sampled.includes(u)).map(([k, v]) => [k, text(v)])),
                samplers: Object.fromEntries(sampled.map(([k, [v]]) => [k, describe(units.get(v as number))])),
            });
            cleared = null;
        },
    };

    const samplers = new Set<number>();

    const setInt = calls.uniform1i as (name: string, value: number) => void;

    calls.uniform1i = (name: string, value: number) => {
        samplers.add(value);
        setInt(name, value);
    };

    const gl = new Proxy({} as Record<string, unknown>, {
        get(_, key) {
            if (key === 'canvas') return canvas;

            if (key === 'drawingBufferWidth') return canvas.width;

            if (key === 'drawingBufferHeight') return canvas.height;

            if (key === 'TEXTURE0') return 0;

            if (typeof key !== 'string') return undefined;

            if (/^[A-Z][A-Z0-9_]+$/.test(key)) return key;

            return calls[key] ?? (() => undefined);
        },
    }) as unknown as WebGL2RenderingContext;

    return {
        gl,
        draws,
        alive,
        isLost: () => lost,
        lose() {
            lost = true;
        },
        restore() {
            lost = false;
            epoch += 1;
            units.clear();
            uniforms.clear();
            caps.clear();
            alive.clear();
        },
    };
}

export type StatefulGl = ReturnType<typeof statefulGl>;
