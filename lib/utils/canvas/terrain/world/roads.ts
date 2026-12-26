import { createStripBuffer, STRIP_STRIDE } from './strip-buffer';

import { bindUnit, createProgram, type Program } from '@/lib/utils/canvas/gl';
import { GLSL_LIFT_VERTEX } from '@/lib/utils/canvas/terrain/world/glsl/lift-glsl';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
import type { TerrainPath } from '@/types/maps/terrain';

export const SEGMENTS = 6;

/** The quad reaches past the stroke edge so the wobble and the shadow have room. */
export const STRIP_REACH = 1.4;

const TEX_UNIT = 1;

export const ROAD_VS = `#version 300 es
in vec2 pos;
in vec3 lc;
uniform vec3 uView;
uniform vec2 uOut;${GLSL_LIFT_VERTEX}
out vec3 vLc;
out vec2 vPos;
void main(){
  vLc=lc;
  vPos=pos;
  vec2 s=(vec2(pos.x,pos.y-liftBase(pos))-uView.xy)*uView.z;
  gl_Position=vec4(s.x/uOut.x*2.-1.,1.-s.y/uOut.y*2.,0.,1.);
}`;

export const ROAD_FS = `#version 300 es
precision highp float;
in vec3 vLc;
in vec2 vPos;
uniform sampler2D uTex;
uniform float uHasTex;
uniform float uUnit;
uniform float uSeed;
out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){
  vec2 px=vPos/uUnit;
  float v=vLc.x;
  float along=vLc.y/uUnit;
  float wob=(fbm(vec2(along/34.,uSeed+vLc.z*7.))-.5)*.3+(fbm(px/8.+uSeed)-.5)*.16;
  float e=abs(v)+wob;
  float body=1.-smoothstep(.72,1.,e);
  float shadow=.3*(1.-smoothstep(.85,1.4,e));
  vec3 dirt=uHasTex>.5?mix(texture(uTex,px/230.).rgb,texture(uTex,mat2(.8,-.6,.6,.8)*px/150.+.37).rgb,.4):vec3(.45,.32,.18);
  vec3 col=dirt*(.9+.2*fbm(px/40.+uSeed));
  float rut=exp(-pow((abs(v)-.3)/.07,2.))*(.5+.5*fbm(vec2(along/18.,v*3.)+uSeed));
  col*=1.-.22*rut;
  col*=1.-.38*smoothstep(.5,.86,e);
  o=vec4(col*body,body+shadow*(1.-body));
}`;

export interface Strip {
    line: readonly [number, number][];
    /** Full width at every vertex of `line`. */
    widths: readonly number[];
    seed: number;
}

/** Triangle list of (x, y, across, along, seed) for strokes; shared joins so soft edges never double-blend. */
export function buildStripMesh(strips: readonly Strip[]): {
    data: Float32Array;
    count: number;
} {
    const out: number[] = [];

    for (const { line, widths, seed } of strips) {
        const sides: number[][] = [];

        let s = 0;

        for (let i = 0; i < line.length; i++) {
            if (i > 0)
                s += Math.hypot(
                    line[i][0] - line[i - 1][0],
                    line[i][1] - line[i - 1][1]
                );

            const a = line[Math.max(0, i - 1)];

            const b = line[Math.min(line.length - 1, i + 1)];

            const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;

            const nx = -(b[1] - a[1]) / len;

            const ny = (b[0] - a[0]) / len;

            const [px, py] = line[i];

            const half = (widths[i] / 2) * STRIP_REACH;

            sides.push([
                px + nx * half,
                py + ny * half,
                -STRIP_REACH,
                s,
                seed,
                px - nx * half,
                py - ny * half,
                STRIP_REACH,
            ]);
        }

        for (let i = 1; i < sides.length; i++) {
            const p = sides[i - 1];

            const q = sides[i];

            const v = (m: number[], side: 0 | 1) =>
                side === 0
                    ? [m[0], m[1], m[2], m[3], m[4]]
                    : [m[5], m[6], m[7], m[3], m[4]];

            out.push(
                ...v(p, 0),
                ...v(p, 1),
                ...v(q, 0),
                ...v(q, 0),
                ...v(p, 1),
                ...v(q, 1)
            );
        }
    }

    const data = new Float32Array(out);

    return { data, count: data.length / STRIP_STRIDE };
}

export function buildRoadMesh(paths: readonly TerrainPath[]): {
    data: Float32Array;
    count: number;
} {
    const strips: Strip[] = [];

    paths.forEach((path, index) => {
        if (
            path.kind !== 'road' ||
            (path.style ?? 'tract') !== 'tract' ||
            path.pts.length < 2 ||
            !(path.w > 0)
        )
            return;

        const line = catmullRom(path.pts, SEGMENTS);

        strips.push({
            line,
            widths: line.map(() => path.w),
            seed: (index % 7) / 7,
        });
    });

    return buildStripMesh(strips);
}

export interface RoadLayer {
    set(paths: readonly TerrainPath[], unit: number): void;
    draw(args: {
        view: { x: number; y: number; zoom: number };
        w: number;
        h: number;
        texture?: WebGLTexture;
        seed: number;
        bindLift?: (prog: Program) => void;
    }): void;
    dispose(): void;
}

export function createRoadLayer(gl: WebGL2RenderingContext): RoadLayer | null {
    let program: Program;

    try {
        program = createProgram(gl, ROAD_VS, ROAD_FS);
    } catch {
        return null;
    }

    const { vao, buf, bind } = createStripBuffer(gl);

    bind(program.program);

    let verts = 0;

    let unit = 1;

    return {
        set(paths, nextUnit) {
            const mesh = buildRoadMesh(paths);

            unit = nextUnit;
            verts = mesh.count;
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
        },
        draw({ view, w, h, texture, seed, bindLift }) {
            if (verts === 0) return;

            gl.useProgram(program.program);
            gl.bindVertexArray(vao);
            gl.uniform3f(program.uniform('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(program.uniform('uOut'), w, h);
            gl.uniform1f(program.uniform('uUnit'), unit);
            gl.uniform1f(program.uniform('uSeed'), seed);
            gl.uniform1f(program.uniform('uHasTex'), texture ? 1 : 0);
            gl.uniform1i(program.uniform('uTex'), TEX_UNIT);

            if (texture) bindUnit(gl, TEX_UNIT, texture);

            if (bindLift) bindLift(program);
            else gl.uniform1f(program.uniform('uLift'), 0);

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
