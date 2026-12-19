import { atlasDefines,type AtlasTone } from '@/lib/constants/terrain/atlas';
import { bindUnit, createTexture, type Program } from '@/lib/utils/canvas/terrain/gl';
import { createToneProgram } from '@/lib/utils/canvas/terrain/tone-program';
import { GLSL_ATLAS_GRADE, GLSL_ATLAS_WATER, GLSL_SEA_HELPERS } from '@/lib/utils/canvas/terrain/world/atlas-glsl';
import { buildStripMesh, ROAD_VS, SEGMENTS, type Strip } from '@/lib/utils/canvas/terrain/world/roads';
import { GLSL_NOISE, GLSL_RING, GLSL_WAVES } from '@/lib/utils/canvas/terrain/world/shaders';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
import { riverWidths } from '@/lib/utils/terrain/paths/widths';
import type { TerrainPath } from '@/types/terrain';

const STRIDE = 5;

const TEX_UNIT = 1;

const FIELDS_UNIT = 2;

// Same water as the sea (atlasWater): the river centre is the deep end of the shallow band, the banks fade into land.
export const RIVER_FS = `#version 300 es
precision highp float;
${atlasDefines()}
in vec3 vLc;
in vec2 vPos;
out vec4 o;
uniform sampler2D tSea;
uniform sampler2D uFields;
uniform vec2 uScene;
uniform float uHasFields;
uniform float uUnit;
uniform float uSeed;
uniform float uTime;
uniform float uAnim;
uniform float uPxScale;${GLSL_NOISE}${GLSL_SEA_HELPERS}${GLSL_RING}${GLSL_WAVES}${GLSL_ATLAS_GRADE}${GLSL_ATLAS_WATER}
void main(){
 vec2 px=vPos/uUnit;
 float along=vLc.y/uUnit;
 float wob=(fbm(vec2(along/34.,uSeed+vLc.z*7.))-.5)*.16;
 float e=max(abs(vLc.x)+wob,0.);
 float body=1.-smoothstep(.7,1.,e);
 // over open sea the sea pass already is this water; fade out so no pale stripe shows
 vec4 fl=texture(uFields,vPos/uScene);
 body*=mix(1.,smoothstep(.42,.58,mix(fl.r,fl.g,.55)),uHasFields);
 float w=.36+.42*smoothstep(.3,1.,e);
 float wm=.5-.35*min(e,1.)+(fbm(px/60.+uSeed)-.5)*.1;
 float dpx=(1.-e)/max(fwidth(e),1e-4)/uPxScale;
 vec3 col=atlasGradeSea(atlasWater(px,w,wm,dpx,1.,0.,.3,0.,0.,0.));
 o=vec4(col*body,body);
}`;

export function buildRiverMesh(paths: readonly TerrainPath[]): { data: Float32Array; count: number } {
    const strips: Strip[] = [];

    paths.forEach((path, index) => {
        if (path.kind !== 'river' || path.pts.length < 2 || !(path.w > 0)) return;

        const line = catmullRom(path.pts, SEGMENTS);

        strips.push({ line, widths: riverWidths(path, line), seed: (index % 7) / 7 });
    });

    return buildStripMesh(strips);
}

export interface RiverLayer {
    setTone(tone: AtlasTone): void;
    set(paths: readonly TerrainPath[], unit: number): void;
    draw(args: {
        view: { x: number; y: number; zoom: number };
        w: number;
        h: number;
        sea?: WebGLTexture;
        fields?: WebGLTexture;
        scene?: { w: number; h: number };
        seed: number;
        time: number;
        anim: boolean;
        bindLift?: (prog: Program) => void;
    }): void;
    dispose(): void;
}

export function createRiverLayer(gl: WebGL2RenderingContext): RiverLayer | null {
    const tones = createToneProgram(gl, ROAD_VS, RIVER_FS);

    let program: Program;

    let tone: AtlasTone = 'inkarnate';

    try {
        program = tones.get(tone);
    } catch {
        return null;
    }

    const vao = gl.createVertexArray();

    const buf = gl.createBuffer();

    const blank = createTexture(gl, { repeat: true });

    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));

    const bindAttribs = () => {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);

        (['pos', 'lc'] as const).forEach((name, i) => {
            const loc = gl.getAttribLocation(program.program, name);

            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, i === 0 ? 2 : 3, gl.FLOAT, false, STRIDE * 4, i * 8);
        });

        gl.bindVertexArray(null);
    };

    bindAttribs();

    let verts = 0;

    let unit = 1;

    return {
        setTone(next) {
            if (next === tone) return;

            try {
                program = tones.get(next);
            } catch (e) {
                console.error('terrain: river tone program failed, keeping the previous one', e);

                return;
            }

            tone = next;
            bindAttribs();
        },
        set(paths, nextUnit) {
            const mesh = buildRiverMesh(paths);

            unit = nextUnit;
            verts = mesh.count;
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
        },
        draw({ view, w, h, sea, fields, scene, seed, time, anim, bindLift }) {
            if (verts === 0) return;

            gl.useProgram(program.program);
            gl.bindVertexArray(vao);
            gl.uniform3f(program.uniform('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(program.uniform('uOut'), w, h);
            gl.uniform1f(program.uniform('uUnit'), unit);
            gl.uniform1f(program.uniform('uSeed'), seed);
            gl.uniform1f(program.uniform('uTime'), time);
            gl.uniform1f(program.uniform('uAnim'), anim ? 1 : 0);
            gl.uniform1f(program.uniform('uPxScale'), Math.max(1, view.zoom * unit));
            bindUnit(gl, TEX_UNIT, sea ?? blank);
            gl.uniform1i(program.uniform('tSea'), TEX_UNIT);
            bindUnit(gl, FIELDS_UNIT, fields ?? blank);
            gl.uniform1i(program.uniform('uFields'), FIELDS_UNIT);
            gl.uniform1f(program.uniform('uHasFields'), fields && scene ? 1 : 0);
            gl.uniform2f(program.uniform('uScene'), scene?.w ?? 1, scene?.h ?? 1);

            if (bindLift) bindLift(program);
            else gl.uniform1f(program.uniform('uLift'), 0);

            gl.drawArrays(gl.TRIANGLES, 0, verts);
            gl.bindVertexArray(null);
        },
        dispose() {
            gl.deleteBuffer(buf);
            gl.deleteTexture(blank);
            gl.deleteVertexArray(vao);
            tones.dispose();
        },
    };
}
