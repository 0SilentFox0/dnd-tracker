import { bindUnit, createProgram, type Program } from '@/lib/utils/canvas/gl';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { BODY_FS, FULLSCREEN_VS } from '@/lib/utils/canvas/terrain/shaders';
import { createTextureMap } from '@/lib/utils/canvas/terrain/texture-map';
import { buildLayerUniforms, type LayerUniform, type LayerUniforms } from '@/lib/utils/canvas/terrain/uniforms';
import type { MaterialId, TerrainScene } from '@/types/maps/terrain';

const MASK_UNIT = 0;

const TEX_UNIT = 1;

export interface MaterialPass {
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    draw(frame: TerrainFrame): void;
    /** Alpha only: what is seen of one material below the materials painted after it. */
    drawBody(frame: TerrainFrame, material: MaterialId): void;
    dispose(): void;
}

/** The ground of a battle map: the base material, then every painted material through its mask channel. */
export function createMaterialPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, prog: Program): MaterialPass {
    const surfaces = createTextureMap(gl);

    let uniforms: LayerUniforms | null = null;

    let bodyProg: Program | null = null;

    function drawLayer(
        { uniform: u }: Program,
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

    function begin({ program, uniform: u }: Program, { w, h, view, scene }: TerrainFrame): void {
        gl.useProgram(program);
        gl.bindVertexArray(triVao);
        gl.uniform1i(u('uMask'), MASK_UNIT);
        gl.uniform1i(u('uTex'), TEX_UNIT);
        gl.uniform1f(u('uStyle'), scene.style === 'ink' ? 1 : 0);
        gl.uniform1f(u('uSeed'), scene.seed % 97);
        gl.uniform2f(u('uScene'), scene.size.w, scene.size.h);
        gl.uniform3f(u('uView'), view.x, view.y, view.zoom);
        gl.uniform2f(u('uOut'), w, h);
    }

    /** The base, then the painted materials from the bottom to the top. */
    function eachLayer({ maskTex }: TerrainFrame, { base, layers }: LayerUniforms, visit: (layer: LayerUniforms['base'], mask: WebGLTexture, isBase: boolean) => void): void {
        visit(base, maskTex[0] ?? surfaces.blank, true);

        for (const layer of layers) {
            const mask = maskTex[layer.maskUnit];

            if (mask) visit(layer, mask, false);
        }
    }

    return {
        setScene(scene, textures) {
            uniforms = buildLayerUniforms(scene);

            surfaces.upload(textures);
        },
        draw(frame) {
            if (!uniforms) return;

            begin(prog, frame);
            eachLayer(frame, uniforms, (layer, mask, isBase) => drawLayer(prog, layer, mask, isBase));
        },
        drawBody(frame, material) {
            if (!uniforms) return;

            const body = (bodyProg ??= createProgram(gl, FULLSCREEN_VS, BODY_FS));

            begin(body, frame);
            begin(prog, frame);

            eachLayer(frame, uniforms, (layer, mask, isBase) => {
                gl.useProgram(prog.program);
                gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
                drawLayer(prog, layer, mask, isBase);

                if (layer.materialId !== material) return;

                gl.useProgram(body.program);
                gl.blendFunc(gl.ONE, gl.ONE);
                drawLayer(body, layer, mask, isBase);
            });
        },
        dispose() {
            surfaces.dispose();

            if (bodyProg) gl.deleteProgram(bodyProg.program);
        },
    };
}
