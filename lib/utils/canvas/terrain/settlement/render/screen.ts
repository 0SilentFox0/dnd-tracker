import type { Composite } from '@/lib/utils/canvas/terrain/settlement/render/composite';
import type { SettlementFrame } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { Sheet } from '@/lib/utils/canvas/terrain/settlement/render/tile-surface';
import type { WaterLayer } from '@/lib/utils/canvas/terrain/settlement/water/layer';
import type { Settlement } from '@/types/maps/terrain';

export interface Screen {
    clear(frame: SettlementFrame): void;
    /** The water, then the painted sheet over it. */
    draw(frame: SettlementFrame, s: Settlement, k: number, sheet: Pick<Sheet, 'texture' | 'rect' | 'st'>): void;
}

export function createScreen(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, water: WaterLayer, composite: Composite): Screen {
    function clear(a: SettlementFrame): void {
        gl.viewport(0, 0, a.w, a.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    return {
        clear,
        draw(a, s, k, { texture, rect, st }) {
            clear(a);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.bindVertexArray(triVao);
            water.draw(a, s, k, st);
            composite.draw(a, s, k, st, texture, rect);
            gl.bindVertexArray(null);
            gl.activeTexture(gl.TEXTURE0);
        },
    };
}
