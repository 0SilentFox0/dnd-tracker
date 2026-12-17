import { TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import type { Program } from '@/lib/utils/canvas/terrain/gl';
import { hexToRgb } from '@/lib/utils/terrain/color';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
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

function pushQuad(out: number[], a: [number, number], b: [number, number], half: number, rgb: Rgb): void {
    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const len = Math.hypot(dx, dy);

    if (len === 0) return;

    const nx = (-dy / len) * half;

    const ny = (dx / len) * half;

    const ex = (dx / len) * half * 0.5;

    const ey = (dy / len) * half * 0.5;

    const p = [
        [a[0] - ex + nx, a[1] - ey + ny],
        [a[0] - ex - nx, a[1] - ey - ny],
        [b[0] + ex + nx, b[1] + ey + ny],
        [b[0] + ex - nx, b[1] + ey - ny],
    ];

    for (const i of [0, 1, 2, 2, 1, 3]) out.push(p[i][0], p[i][1], rgb[0], rgb[1], rgb[2], 1);
}

/** Triangle list (x, y, r, g, b, a in scene px): casings first, then cores, so joins stay clean. */
export function buildPathMesh(
    paths: readonly TerrainPath[],
    style: TerrainStyle
): { data: Float32Array; count: number } {
    const casings: number[] = [];

    const cores: number[] = [];

    for (const path of paths) {
        const colors = pathColors(path, style);

        if (!colors || path.pts.length < 2 || !(path.w > 0)) continue;

        const line = catmullRom(path.pts, SEGMENTS);

        for (let i = 1; i < line.length; i++) {
            pushQuad(casings, line[i - 1], line[i], (path.w / 2) * (1 + CASING_EXTRA * 0.5) + 1, colors.casing);
            pushQuad(cores, line[i - 1], line[i], path.w / 2, colors.core);
        }
    }

    const data = new Float32Array([...casings, ...cores]);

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
    set(paths: readonly TerrainPath[], style: TerrainStyle): void;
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
        set(paths, style) {
            const mesh = buildPathMesh(paths, style);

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
