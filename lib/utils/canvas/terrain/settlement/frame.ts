import type { Program } from '@/lib/utils/canvas/terrain/gl';
import type { Settlement } from '@/types/terrain';

export interface SettlementView {
    x: number;
    y: number;
    zoom: number;
}

export interface SettlementFrame {
    w: number;
    h: number;
    view: SettlementView;
    time: number;
}

/** Part of the settlement in su. */
export interface SuRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

export const MAX_EDGE = 4096;

/** `k` = scene units per su. */
export function setFrameUniforms(gl: WebGL2RenderingContext, p: Program, a: SettlementFrame, s: Settlement, k: number): void {
    gl.uniform1f(p.uniform('uK'), k);
    gl.uniform3f(p.uniform('uView'), a.view.x, a.view.y, a.view.zoom);
    gl.uniform2f(p.uniform('uOut'), a.w, a.h);
    gl.uniform2f(p.uniform('uRes'), s.w, s.h);
}
