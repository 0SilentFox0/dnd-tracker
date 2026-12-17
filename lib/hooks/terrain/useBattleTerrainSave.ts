'use client';

import { useTerrainSave } from './useTerrainSave';

import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainOwnerRef, TerrainScene } from '@/types/terrain';

export interface BattleTerrainSaveInput {
    scene: TerrainScene;
    masks: MaskSet;
    dirtyMasks: Set<number>;
    map: BattleMapSaveInput;
}

export function useBattleTerrainSave(ref: TerrainOwnerRef | null) {
    const terrainSave = useTerrainSave(ref);

    const save = ({ scene, masks, dirtyMasks, map }: BattleTerrainSaveInput) =>
        terrainSave.save({
            scene,
            masks,
            dirtyMasks,
            battleSave: buildBattleTerrainSave({ save: map, scene, masks }),
        });

    return { save, saving: terrainSave.saving, conflict: terrainSave.conflict };
}
