'use client';

import { useTerrainSave } from './useTerrainSave';

import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { composeTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import type { TerrainOwnerRef, TerrainScene } from '@/types/terrain';

export interface BattleTerrainSaveInput {
    scene: TerrainScene;
    masks: MaskSet;
    dirtyMasks: Set<number>;
    map: BattleMapSaveInput;
}

export function useBattleTerrainSave(ref: TerrainOwnerRef | null) {
    const terrainSave = useTerrainSave(ref);

    const save = ({ scene, masks, dirtyMasks, map }: BattleTerrainSaveInput) => {
        const { cols, rows, gridType, terrain } = map.map;

        const coverage = battleCoverage(masks, scene.materials.length, {
            cols,
            rows,
            gridType,
        });

        const derived = deriveTerrainMechanics({
            scene,
            coverage,
            prevTerrain: terrain,
            grid: gridType,
        });

        return terrainSave.save({
            scene,
            masks,
            dirtyMasks,
            battleSave: composeTerrainSave({ save: map, scene, derived }),
        });
    };

    return { save, saving: terrainSave.saving, conflict: terrainSave.conflict };
}
