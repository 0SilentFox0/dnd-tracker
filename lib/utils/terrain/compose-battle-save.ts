import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { bakedBackgroundSpan } from '@/lib/utils/battle/map-art/bake-size';
import { composeArtSave } from '@/lib/utils/battle/map-art/compose';
import { emptyScene as emptyArtScene } from '@/lib/utils/battle/map-art/scene';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type DerivedTerrainMechanics, deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import type { TerrainScene } from '@/types/terrain';

export function composeTerrainSave(input: {
    save: BattleMapSaveInput;
    scene: TerrainScene;
    derived: DerivedTerrainMechanics;
}): BattleMapSaveInput {
    const { save, scene, derived } = input;

    const battle = scene.battle;

    if (!battle) throw new Error('composeTerrainSave needs a battle scene');

    const artScene = {
        ...emptyArtScene(),
        walls: battle.walls,
        openings: battle.openings,
        lights: battle.lights,
        ambient: battle.ambient,
        blocked: Object.fromEntries(derived.blocked.map((k) => [k, null])),
    };

    const composed = composeArtSave({ save, scene: artScene });

    // a look is drawn over the picture and would hide the painted terrain
    const { terrain: _old, sightBlocked: _sight, gridOffset: _offset, look: _look, ...map } = composed.map;

    return {
        ...composed,
        map: {
            ...map,
            ...bakedBackgroundSpan(save.map),
            ...(Object.keys(derived.terrain).length ? { terrain: derived.terrain } : {}),
            ...(derived.sightBlocked.length ? { sightBlocked: derived.sightBlocked } : {}),
        },
    };
}

export function buildBattleTerrainSave(input: {
    save: BattleMapSaveInput;
    scene: TerrainScene;
    masks: MaskSet;
}): BattleMapSaveInput {
    const { save, scene, masks } = input;

    const { cols, rows, gridType, terrain } = save.map;

    const derived = deriveTerrainMechanics({
        scene,
        coverage: battleCoverage(masks, scene.materials.length, { cols, rows, gridType }),
        prevTerrain: terrain,
        grid: gridType,
    });

    return composeTerrainSave({ save, scene, derived });
}

/**
 * The map part of a terrain save. While the map has no terrain of its own, or when its size changed since the opening,
 * the version it was opened with goes out: a change made elsewhere is then a conflict and not a silent loss.
 * Overwriting takes the fresh version and the size of the scene.
 */
export function terrainSaveBase(input: {
    fresh: BattleMapSaveInput;
    scene: TerrainScene;
    opened: { version: number; own: boolean };
    overwrite: boolean;
}): BattleMapSaveInput {
    const { fresh, scene, opened, overwrite } = input;

    const { cols, rows } = scene.battle ?? fresh.map;

    const resized = cols !== fresh.map.cols || rows !== fresh.map.rows;

    if (overwrite) return resized ? { ...fresh, map: { ...fresh.map, cols, rows } } : fresh;

    return opened.own && !resized ? fresh : { ...fresh, expectedVersion: opened.version };
}
