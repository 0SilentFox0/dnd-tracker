import { TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import type { Program } from '@/lib/utils/canvas/terrain/gl';
import { hexToRgb } from '@/lib/utils/terrain/color';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
import { riverWidths } from '@/lib/utils/terrain/paths/widths';
import type { TerrainPath, TerrainStyle } from '@/types/terrain';

export const PATH_STRIDE = 6;

const SEGMENTS = 6;

const CASING_EXTRA = 0.5;

type Rgb = [number, number, number];

const KIND_COLORS: Record<'road' | 'wall', Record<TerrainStyle, { core: string; casing: string }>> = {
    road: {
        color: { core: '#a3835a', casing: '#5e4529' },
        ink: { core: '#d2c7ac', casing: '#4a4234' },
    },
    wall: {
        color: { core: '#8a8a86', casing: '#3a3a38' },
        ink: { core: '#cfc8b5', casing: '#3a352b' },
    },
};

function hex(h: string): Rgb {
    const [r, g, b] = hexToRgb(h);

    return [r / 255, g / 255, b / 255];
}

export function pathColors(path: TerrainPath, style: TerrainStyle): { core: Rgb; casing: Rgb } | null {
    if (path.kind === 'river') return null;

    const material = path.material ? TERRAIN_MATERIALS[path.material] : undefined;

    if (material) {
        const [, mid, dark] = material.look[style].palette;

        return { core: hex(mid), casing: hex(dark) };
    }

    const c = KIND_COLORS[path.kind][style];

    return { core: hex(c.core), casing: hex(c.casing) };
}

function pushQuad(
    out: number[],
    a: [number, number],
    b: [number, number],
    halfA: number,
    halfB: number,
    rgb: Rgb,
    overlap = 0.5,
    alpha = 1
): void {
    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const len = Math.hypot(dx, dy);

    if (len === 0) return;

    const ux = dx / len;

    const uy = dy / len;

    const ea = halfA * overlap;

    const eb = halfB * overlap;

    const p = [
        [a[0] - ux * ea - uy * halfA, a[1] - uy * ea + ux * halfA],
        [a[0] - ux * ea + uy * halfA, a[1] - uy * ea - ux * halfA],
        [b[0] + ux * eb - uy * halfB, b[1] + uy * eb + ux * halfB],
        [b[0] + ux * eb + uy * halfB, b[1] + uy * eb - ux * halfB],
    ];

    for (const i of [0, 1, 2, 2, 1, 3]) out.push(p[i][0], p[i][1], rgb[0], rgb[1], rgb[2], alpha);
}

export interface PathMeshOptions {
    /** World scenes draw rivers (tapered) and styled roads; otherwise rivers are mask material. */
    world?: boolean;
    /** Scene units per reference pixel (bank lines are 1 ref-px). */
    unit?: number;
    /** False when rivers are drawn by the water layer instead. */
    rivers?: boolean;
}

const WORLD_WATER: Rgb = [0.33 * 0.85, 0.58 * 0.85, 0.64 * 0.85];

const WORLD_COLORS = {
    river: {
        color: { core: WORLD_WATER, casing: [WORLD_WATER[0] * 0.6, WORLD_WATER[1] * 0.6, WORLD_WATER[2] * 0.6] as Rgb },
        ink: { core: [0.9, 0.83, 0.67] as Rgb, casing: [0.27, 0.18, 0.1] as Rgb },
    },
    // The colour tract is a textured shader pass (world/roads.ts); the mesh holds trails and the ink tract.
    road: {
        color: { core: [0.3, 0.2, 0.1] as Rgb, casing: [0.93, 0.88, 0.74] as Rgb },
        ink: { core: [0.9, 0.83, 0.67] as Rgb, casing: [0.27, 0.18, 0.1] as Rgb },
    },
};

const TRAIL_DASH = 2.5;

const TRAIL_GAP = 1.5;

const HALO = 1.6;

function pushDashed(out: number[], line: readonly [number, number][], half: number, rgb: Rgb, haloHalf = half, alpha = 1): void {
    const dash = half * 2 * TRAIL_DASH;

    const period = dash + half * 2 * TRAIL_GAP;

    let at = 0;

    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1];

        const b = line[i];

        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (len === 0) continue;

        let s = 0;

        while (s < len) {
            const phase = at % period;

            const inDash = phase < dash;

            // a boundary hit with float residue would give a step too small to move `at`, and the loop never ends
            const left = inDash ? dash - phase : period - phase;

            const step = Math.min(len - s, left > period * 1e-6 ? left : period * 1e-6);

            if (inDash) {
                const t0 = s / len;

                const t1 = (s + step) / len;

                pushQuad(
                    out,
                    [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0],
                    [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1],
                    haloHalf,
                    haloHalf,
                    rgb,
                    0,
                    alpha
                );
            }

            s += step;
            at += step;
        }
    }
}

function buildWorldMesh(
    paths: readonly TerrainPath[],
    style: TerrainStyle,
    unit: number,
    rivers: boolean
): { data: Float32Array; count: number } {
    const out: number[] = [];

    for (const kind of ['river', 'road'] as const) {
        const casings: number[] = [];

        const cores: number[] = [];

        const colors = WORLD_COLORS[kind][style];

        const bank = unit * (style === 'ink' ? 1.4 : 1);

        for (const path of paths) {
            if (path.kind !== kind || path.pts.length < 2 || !(path.w > 0) || (kind === 'river' && !rivers)) continue;

            const line = catmullRom(path.pts, SEGMENTS);

            if (kind === 'road' && path.style === 'trail') {
                if (style === 'color') pushDashed(casings, line, path.w / 2, colors.casing, (path.w / 2) * HALO, 0.4);

                pushDashed(cores, line, path.w / 2, style === 'ink' ? colors.casing : colors.core);

                continue;
            }

            if (kind === 'road' && style === 'color') continue;

            const widths = kind === 'river' ? riverWidths(path, line) : null;

            const half = (i: number) => (widths ? widths[i] : path.w) / 2;

            for (let i = 1; i < line.length; i++) {
                pushQuad(casings, line[i - 1], line[i], half(i - 1) + bank, half(i) + bank, colors.casing);
                pushQuad(cores, line[i - 1], line[i], half(i - 1), half(i), colors.core);
            }
        }

        // spread push overflows the call stack on generated worlds with many river vertices
        for (const v of casings) out.push(v);
        for (const v of cores) out.push(v);
    }

    const data = new Float32Array(out);

    return { data, count: data.length / PATH_STRIDE };
}

/** Triangle list (x, y, r, g, b, a in scene px): casings first, then cores, so joins stay clean. */
export function buildPathMesh(
    paths: readonly TerrainPath[],
    style: TerrainStyle,
    options: PathMeshOptions = {}
): { data: Float32Array; count: number } {
    if (options.world) return buildWorldMesh(paths, style, options.unit ?? 1, options.rivers ?? true);

    const casings: number[] = [];

    const cores: number[] = [];

    for (const path of paths) {
        const colors = pathColors(path, style);

        if (!colors || path.pts.length < 2 || !(path.w > 0)) continue;

        const line = catmullRom(path.pts, SEGMENTS);

        const casingHalf = (path.w / 2) * (1 + CASING_EXTRA * 0.5) + 1;

        for (let i = 1; i < line.length; i++) {
            pushQuad(casings, line[i - 1], line[i], casingHalf, casingHalf, colors.casing);
            pushQuad(cores, line[i - 1], line[i], path.w / 2, path.w / 2, colors.core);
        }
    }

    const data = new Float32Array(casings.length + cores.length);

    data.set(casings);
    data.set(cores, casings.length);

    return { data, count: data.length / PATH_STRIDE };
}

export const PATH_VS = `#version 300 es
in vec2 pos;
in vec4 col;
uniform vec3 uView;
uniform vec2 uOut;
out vec4 vCol;
void main(){
  vCol=col;
  vec2 s=(pos-uView.xy)*uView.z;
  gl_Position=vec4(s.x/uOut.x*2.-1.,1.-s.y/uOut.y*2.,0.,1.);
}`;

export const PATH_FS = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 o;
void main(){o=vec4(vCol.rgb*vCol.a,vCol.a);}`;

export interface PathLayer {
    set(paths: readonly TerrainPath[], style: TerrainStyle, options?: PathMeshOptions): void;
    draw(view: { x: number; y: number; zoom: number }, w: number, h: number): void;
    dispose(): void;
}

export function createPathLayer(gl: WebGL2RenderingContext, program: Program): PathLayer {
    const vao = gl.createVertexArray();

    const buf = gl.createBuffer();

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);

    (['pos', 'col'] as const).forEach((name, i) => {
        const loc = gl.getAttribLocation(program.program, name);

        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, i === 0 ? 2 : 4, gl.FLOAT, false, PATH_STRIDE * 4, i * 8);
    });

    gl.bindVertexArray(null);

    let verts = 0;

    return {
        set(paths, style, options) {
            const mesh = buildPathMesh(paths, style, options);

            verts = mesh.count;
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
        },
        draw(view, w, h) {
            if (verts === 0) return;

            gl.useProgram(program.program);
            gl.bindVertexArray(vao);
            gl.uniform3f(program.uniform('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(program.uniform('uOut'), w, h);
            gl.drawArrays(gl.TRIANGLES, 0, verts);
            gl.bindVertexArray(null);
        },
        dispose() {
            gl.deleteBuffer(buf);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program.program);
        },
    };
}
