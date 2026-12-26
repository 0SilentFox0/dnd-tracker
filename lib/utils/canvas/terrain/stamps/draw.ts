import { stampLookOf } from '@/lib/constants/terrain/world-channels';
import type { Program } from '@/lib/utils/canvas/gl';
import type { TerrainScene } from '@/types/maps/terrain';

/** Grading applies to painted stamps of world scenes only. */
export const stampGradeOn = (scene: Pick<TerrainScene, 'mode' | 'stampLook'>) =>
    scene.mode === 'world' && stampLookOf(scene) === 'painted';

interface StampPass {
    scene: TerrainScene;
    view: { x: number; y: number; zoom: number };
    w: number;
    h: number;
    count: number;
    bindLift?: (prog: Program) => void;
}

export function drawStampPass(gl: WebGL2RenderingContext, prog: Program, { scene, view, w, h, count, bindLift }: StampPass): void {
    const grade = stampGradeOn(scene);

    gl.useProgram(prog.program);
    gl.uniform1i(prog.uniform('uAtlas'), 2);
    gl.uniform3f(prog.uniform('uView'), view.x, view.y, view.zoom);
    gl.uniform2f(prog.uniform('uOut'), w, h);
    gl.uniform1f(prog.uniform('uGrade'), grade ? 1 : 0);
    gl.uniform1f(prog.uniform('uInk'), scene.style === 'ink' ? 1 : 0);

    if (bindLift) bindLift(prog);
    else gl.uniform1f(prog.uniform('uLift'), 0);

    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
}
