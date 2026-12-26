import { mapToArtScene } from '@/lib/utils/battle/look/art-scene';
import { sceneFromMap } from '@/lib/utils/battle/map-art/scene';
import { type ConvertMap, fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import { growMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MaterialId, TerrainScene } from '@/types/maps/terrain';

const GROUND: MaterialId = 'grass';

/**
 * First scene of a map that has neither terrain nor art. A terrain save rewrites walls, doors, blocked cells and light
 * from the scene, so everything the map has of them starts in it; the floor of a look becomes materials.
 */
export function fromMap(
    map: Omit<BattleMapConfig, 'background' | 'opacity'>,
    dims: ConvertMap
): { scene: TerrainScene; masks: MaskSet } {
    const { cols, rows, look } = map;

    const floors = look ? mapToArtScene({ cols, rows, look }).floors : {};

    const opened = fromMapArtScene({ ...sceneFromMap(map), floors }, dims, GROUND);

    growMaskSet(opened.masks, 1);

    return opened;
}
