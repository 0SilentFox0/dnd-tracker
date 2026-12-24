import { bindUnit, type Program } from '@/lib/utils/canvas/gl';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { createTextureMap } from '@/lib/utils/canvas/terrain/texture-map';
import { buildLayerUniforms, type LayerUniform, type LayerUniforms } from '@/lib/utils/canvas/terrain/uniforms';
import type { TerrainScene } from '@/types/terrain';

const MASK_UNIT = 0;

const TEX_UNIT = 1;

export interface MaterialPass {
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    draw(frame: TerrainFrame): void;
    dispose(): void;
}

/** The ground of a battle map: the base material, then every painted material through its mask channel. */
export function createMaterialPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, prog: Program): MaterialPass {
    const surfaces = createTextureMap(gl);

    let uniforms: LayerUniforms | null = null;

    const u = prog.uniform.bind(prog);

    function drawLayer(
        l: Pick<LayerUniform, 'palette' | 'edge' | 'shadow' | 'wash' | 'textureKey'> & { channel?: number },
        mask: WebGLTexture,
        isBase: boolean
    ): void {
        gl.uniform3fv(u('uPal0'), l.palette.subarray(0, 3));
        gl.uniform3fv(u('uPal1'), l.palette.subarray(3, 6));
        gl.uniform3fv(u('uPal2'), l.palette.subarray(6, 9));
        gl.uniform1i(u('uEdge'), l.edge);
        gl.uniform1f(u('uShadow'), l.shadow);
        gl.uniform1f(u('uWash'), l.wash);
        gl.uniform1f(u('uBase'), isBase ? 1 : 0);

        const chan = [0, 0, 0, 0];

        if (l.channel !== undefined) chan[l.channel] = 1;

        gl.uniform4fv(u('uChan'), chan);
        bindUnit(gl, TEX_UNIT, surfaces.get(l.textureKey) ?? surfaces.blank);
        bindUnit(gl, MASK_UNIT, mask);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    return {
        setScene(scene, textures) {
            uniforms = buildLayerUniforms(scene);

            surfaces.upload(textures);
        },
        draw({ w, h, view, scene, maskTex }) {
            if (!uniforms) return;

            gl.useProgram(prog.program);
            gl.bindVertexArray(triVao);
            gl.uniform1i(u('uMask'), MASK_UNIT);
            gl.uniform1i(u('uTex'), TEX_UNIT);
            gl.uniform1f(u('uStyle'), scene.style === 'ink' ? 1 : 0);
            gl.uniform1f(u('uSeed'), scene.seed % 97);
            gl.uniform2f(u('uScene'), scene.size.w, scene.size.h);
            gl.uniform3f(u('uView'), view.x, view.y, view.zoom);
            gl.uniform2f(u('uOut'), w, h);
            drawLayer(uniforms.base, maskTex[0] ?? surfaces.blank, true);

            for (const layer of uniforms.layers) {
                const mask = maskTex[layer.maskUnit];

                if (mask) drawLayer(layer, mask, false);
            }
        },
        dispose() {
            surfaces.dispose();
        },
    };
}
