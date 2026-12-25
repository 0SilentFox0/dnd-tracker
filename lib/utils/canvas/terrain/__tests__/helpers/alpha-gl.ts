type Handle = Record<string, unknown>;

interface Picture {
    w: number;
    h: number;
    data: Uint8Array;
}

export interface Pixel {
    x: number;
    y: number;
}

/** What a draw call covers, by the source of its fragment shader. */
export type AlphaOf = (fs: string, at: Pixel, uniforms: { base: boolean; mask(at: Pixel): number }) => number;

/** A WebGL2 context that draws alpha only: `alphaOf` stands in for the shaders, the blending and the frame buffers are real. */
export function alphaGl(alphaOf: AlphaOf): WebGL2RenderingContext {
    const sources = new Map<Handle, string>();

    const pictures = new Map<Handle, Picture>();

    const targets = new Map<Handle, Handle>();

    const units: Handle[] = [];

    const bound: Record<string, Handle | null> = {};

    let unit = 0;

    let fs = '';

    let blend = ['ONE', 'ONE_MINUS_SRC_ALPHA'];

    let base = false;

    let channel = 0;

    const target = () => pictures.get(targets.get(bound.FRAMEBUFFER ?? {}) ?? {});

    const factor = (name: string, a: number) => ({ ZERO: 0, ONE: 1, ONE_MINUS_SRC_ALPHA: 1 - a })[name] ?? NaN;

    const mask = ({ x, y }: Pixel) => {
        const picture = pictures.get(units[0] ?? {});

        return picture ? picture.data[(y * picture.w + x) * 4 + channel] / 255 : 0;
    };

    const draw = () => {
        const picture = target();

        if (!picture) return;

        const { w, h, data } = picture;

        for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
                const o = ((h - 1 - y) * w + x) * 4 + 3;

                const a = alphaOf(fs, { x, y }, { base, mask });

                data[o] = Math.round(a * 255 * factor(blend[0], a) + data[o] * factor(blend[1], a));
            }
    };

    const calls: Record<string, (...args: never[]) => unknown> = {
        getShaderParameter: () => true,
        getProgramParameter: () => true,
        isProgram: () => true,
        isContextLost: () => false,
        getAttribLocation: () => 0,
        getParameter: () => 4096,
        getUniformLocation: (_: Handle, name: string) => name,
        shaderSource: (shader: Handle, source: string) => void sources.set(shader, source),
        attachShader: (program: Handle, shader: Handle) => void sources.set(program, sources.get(shader) ?? ''),
        useProgram: (program: Handle) => void (fs = sources.get(program) ?? ''),
        blendFunc: (...factors: string[]) => void (blend = factors),
        uniform1f: (name: string, value: number) => void (name === 'uBase' && (base = value > 0.5)),
        uniform4fv: (name: string, value: number[]) => void (name === 'uChan' && (channel = Math.max(0, value.indexOf(1)))),
        activeTexture: (at: number) => void (unit = at),
        bindTexture: (_: string, texture: Handle) => void (units[unit] = texture),
        texImage2D: (...args: unknown[]) => {
            if (args.length !== 9) return;

            const [w, h, data] = [args[3] as number, args[4] as number, args[8] as Uint8Array | null];

            pictures.set(units[unit], { w, h, data: data ? new Uint8Array(data) : new Uint8Array(w * h * 4) });
        },
        bindFramebuffer: (kind: string, buffer: Handle | null) => {
            bound[kind] = buffer;

            if (kind === 'FRAMEBUFFER') bound.READ_FRAMEBUFFER = buffer;
        },
        framebufferTexture2D: (_: string, _at: string, _kind: string, texture: Handle) => void targets.set(bound.FRAMEBUFFER ?? {}, texture),
        blitFramebuffer: () => {
            const from = pictures.get(targets.get(bound.READ_FRAMEBUFFER ?? {}) ?? {});

            const to = target();

            if (from && to)
                for (let y = 0; y < to.h; y++) to.data.set(from.data.subarray((from.h - 1 - y) * to.w * 4, (from.h - y) * to.w * 4), y * to.w * 4);
        },
        readPixels: (...args: unknown[]) => (args[6] as Uint8Array).set(target()?.data ?? []),
        clear: () => void target()?.data.fill(0),
        drawArrays: draw,
        drawArraysInstanced: draw,
    };

    return new Proxy({} as Handle, {
        get: (_, key: string) => {
            if (key === 'TEXTURE0') return 0;

            if (/^[A-Z][A-Z0-9_]+$/.test(key)) return key;

            return calls[key] ?? (key.startsWith('create') ? () => ({}) : () => undefined);
        },
    }) as unknown as WebGL2RenderingContext;
}
