import { stampLookOf } from '@/lib/constants/terrain/world-channels';
import { bindUnit, type Program } from '@/lib/utils/canvas/terrain/gl';
import type { TerrainScene } from '@/types/terrain';

// Lifted mountains hang over the sea; kept off until the oblique look is reworked (RELIEF.liftK holds the tuned strength).
export const DEFAULT_LIFT = 0;

/** Oblique relief applies to the painted atlas look of world maps only. */
export const liftOf = (scene: Pick<TerrainScene, 'mode' | 'stampLook'>): number =>
    scene.mode === 'world' && stampLookOf(scene) === 'painted' ? DEFAULT_LIFT : 0;

/** `uLift` stays 0 until the height texture exists, so shaders skip every lookup. */
export function bindLift(
    gl: WebGL2RenderingContext,
    prog: Program,
    unit: number,
    scene: TerrainScene,
    height: WebGLTexture | null
): void {
    gl.uniform2f(prog.uniform('uScene'), scene.size.w, scene.size.h);
    gl.uniform1f(prog.uniform('uLift'), height ? liftOf(scene) : 0);

    if (!height) return;

    bindUnit(gl, unit, height);
    gl.uniform1i(prog.uniform('uHeight'), unit);
}
