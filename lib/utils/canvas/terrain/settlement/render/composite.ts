import { bindUnit, type Program } from '@/lib/utils/canvas/gl';
import { setFrameUniforms, type SettlementFrame, type SuRect } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { Settlement } from '@/types/maps/terrain';

const VIGNETTE = { c: [10 / 255, 15 / 255, 5 / 255], p: [90 / 255, 60 / 255, 25 / 255] } as const;

const CONTENT_UNIT = 3;

export interface Composite {
    /** Puts the painted `texture` at `rect` over the water, then the vignette. */
    draw(frame: SettlementFrame, s: Settlement, k: number, st: StyleKey, texture: WebGLTexture, rect: SuRect): void;
}

export function createComposite(gl: WebGL2RenderingContext, prog: Program): Composite {
    return {
        draw(frame, s, k, st, texture, rect) {
            gl.useProgram(prog.program);
            setFrameUniforms(gl, prog, frame, s, k);
            gl.uniform1i(prog.uniform('uC'), CONTENT_UNIT);
            gl.uniform4f(prog.uniform('uRect'), rect.x, rect.y, rect.w, rect.h);
            gl.uniform3fv(prog.uniform('uVig'), VIGNETTE[st]);
            bindUnit(gl, CONTENT_UNIT, texture);
            gl.uniform1f(prog.uniform('uMode'), 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.uniform1f(prog.uniform('uMode'), 1);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
    };
}
