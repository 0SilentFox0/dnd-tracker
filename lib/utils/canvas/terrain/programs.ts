import { toneShader } from '@/lib/constants/terrain/atlas-glsl';
import { atlasToneOf } from '@/lib/constants/terrain/world-channels';
import { type ProgramSource, warmPrograms } from '@/lib/utils/canvas/gl';
import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water/shader';
import { STAMP_FS, STAMP_VS } from '@/lib/utils/canvas/terrain/shaders';
import { HEIGHT_FS, RELIEF_VS, SHADE_FS } from '@/lib/utils/canvas/terrain/world/glsl/relief-glsl';
import { BLUR_FS, WORLD_FS, WORLD_FX_FS, WORLD_VS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import { LABEL_FS } from '@/lib/utils/canvas/terrain/world/labels';
import { RIVER_FS } from '@/lib/utils/canvas/terrain/world/river-layer';
import { ROAD_FS, ROAD_VS } from '@/lib/utils/canvas/terrain/world/roads';
import type { AtlasTone, TerrainScene } from '@/types/maps/terrain';

const PLAIN: readonly ProgramSource[] = [[WORLD_VS, BLUR_FS], [WORLD_VS, LABEL_FS], [ROAD_VS, ROAD_FS]];

const TONED: readonly ProgramSource[] = [[WORLD_VS, WORLD_FS], [WORLD_VS, WORLD_FX_FS], [RELIEF_VS, HEIGHT_FS], [RELIEF_VS, SHADE_FS], [ROAD_VS, RIVER_FS], [STAMP_VS, STAMP_FS]];

const LOCATION: readonly ProgramSource[] = [[SETTLEMENT_WATER_VS, SETTLEMENT_WATER_FS], [SETTLEMENT_WATER_VS, SETTLEMENT_COMPOSITE_FS]];

function sourcesOf(scene: TerrainScene): readonly ProgramSource[] {
    if (scene.mode === 'location') return LOCATION;

    if (scene.mode !== 'world') return [];

    const tones = [...new Set<AtlasTone>(['inkarnate', atlasToneOf(scene)])];

    return [...PLAIN, ...tones.flatMap((tone) => TONED.map(([vs, fs]): ProgramSource => [vs, toneShader(fs, tone)]))];
}

/** Compiles what a scene needs before the renderer asks for it, so that the page does not stand still meanwhile. */
export function createProgramWarmer(gl: WebGL2RenderingContext, ready: readonly ProgramSource[]) {
    const known = new Set(ready.map(([, fs]) => fs));

    let running: Promise<unknown> = Promise.resolve();

    return async (scene: TerrainScene): Promise<void> => {
        const fresh = sourcesOf(scene).filter(([, fs]) => !known.has(fs));

        fresh.forEach(([, fs]) => known.add(fs));

        if (fresh.length > 0) running = Promise.all([running, warmPrograms(gl, fresh)]);

        await running;
    };
}
