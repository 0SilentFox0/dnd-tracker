import { getMaterial } from '@/lib/constants/terrain';
import { ROOF_IDS } from '@/lib/constants/terrain/materials/location';
import { BUILDING_FS, BUILDING_VS } from '@/lib/utils/canvas/terrain/building-shaders';
import {
    bindUnit,
    createProgram,
    createTexture,
    type Program,
    uploadImage,
} from '@/lib/utils/canvas/terrain/gl';
import { BUILDING_STRIDE } from '@/lib/utils/terrain/buildings/render-data';
import type { MaterialId, TerrainStyle } from '@/types/terrain';

export const ROOF_CELL = 256;

const ROOF_UNIT = 3;

const Y_OFFSET = 1;

export function sortInstancesByY(data: Float32Array): Float32Array {
    const count = data.length / BUILDING_STRIDE;

    const order = Array.from({ length: count }, (_, i) => i).sort(
        (a, b) => data[a * BUILDING_STRIDE + Y_OFFSET] - data[b * BUILDING_STRIDE + Y_OFFSET]
    );

    const out = new Float32Array(data.length);

    order.forEach((src, dst) => {
        out.set(
            data.subarray(src * BUILDING_STRIDE, (src + 1) * BUILDING_STRIDE),
            dst * BUILDING_STRIDE
        );
    });

    return out;
}

function fallbackColor(id: string, style: TerrainStyle): string {
    try {
        return getMaterial(id).look[style].palette[0];
    } catch {
        return '#888888';
    }
}

export function buildRoofAtlas(
    roofs: Map<MaterialId, TexImageSource>,
    style: TerrainStyle
): HTMLCanvasElement {
    const atlas = document.createElement('canvas');

    atlas.width = ROOF_CELL;
    atlas.height = ROOF_CELL * ROOF_IDS.length;

    const ctx = atlas.getContext('2d');

    if (!ctx) return atlas;

    ROOF_IDS.forEach((id, i) => {
        const src = roofs.get(id);

        if (src) {
            ctx.drawImage(src as CanvasImageSource, 0, i * ROOF_CELL, ROOF_CELL, ROOF_CELL);
        } else {
            ctx.fillStyle = fallbackColor(id, style);
            ctx.fillRect(0, i * ROOF_CELL, ROOF_CELL, ROOF_CELL);
        }
    });

    return atlas;
}

export interface BuildingsPass {
    set(instances: Float32Array, roofs: Map<MaterialId, TexImageSource>): void;
    draw(view: { x: number; y: number; zoom: number }, w: number, h: number, style: TerrainStyle): void;
    dispose(): void;
}

export function createBuildingsPass(gl: WebGL2RenderingContext): BuildingsPass | null {
    let prog: Program;

    try {
        prog = createProgram(gl, BUILDING_VS, BUILDING_FS);
    } catch {
        return null;
    }

    const vao = gl.createVertexArray();

    gl.bindVertexArray(vao);

    const cornerBuf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    const cornerLoc = gl.getAttribLocation(prog.program, 'corner');

    gl.enableVertexAttribArray(cornerLoc);
    gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);

    const instBuf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);

    (['iA', 'iB', 'iC', 'iD'] as const).forEach((name, i) => {
        const loc = gl.getAttribLocation(prog.program, name);

        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, BUILDING_STRIDE * 4, i * 16);
        gl.vertexAttribDivisor(loc, 1);
    });

    gl.bindVertexArray(null);

    const roofTex = createTexture(gl, { repeat: true });

    let count = 0;

    let roofs = new Map<MaterialId, TexImageSource>();

    let atlasStyle: TerrainStyle | null = null;

    return {
        set(instances, nextRoofs) {
            const sorted = sortInstancesByY(instances);

            count = sorted.length / BUILDING_STRIDE;
            roofs = nextRoofs;
            atlasStyle = null;
            gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
            gl.bufferData(gl.ARRAY_BUFFER, sorted, gl.DYNAMIC_DRAW);
        },
        draw(view, w, h, style) {
            if (count === 0) return;

            if (atlasStyle !== style) {
                uploadImage(gl, roofTex, buildRoofAtlas(roofs, style));
                atlasStyle = style;
            }

            gl.useProgram(prog.program);
            gl.bindVertexArray(vao);
            gl.uniform1i(prog.uniform('uRoofs'), ROOF_UNIT);
            gl.uniform1f(prog.uniform('uRoofCount'), ROOF_IDS.length);
            gl.uniform1f(prog.uniform('uZoom'), view.zoom);
            gl.uniform3f(prog.uniform('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(prog.uniform('uOut'), w, h);
            bindUnit(gl, ROOF_UNIT, roofTex);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            gl.bindVertexArray(null);
            gl.activeTexture(gl.TEXTURE0);
        },
        dispose() {
            gl.deleteTexture(roofTex);
            gl.deleteBuffer(cornerBuf);
            gl.deleteBuffer(instBuf);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(prog.program);
        },
    };
}
