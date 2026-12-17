import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { composeArtSave } from '@/lib/utils/battle/map-art/compose';
import { emptyScene as emptyArtScene } from '@/lib/utils/battle/map-art/scene';
import type { DerivedTerrainMechanics } from '@/lib/utils/terrain/mechanics';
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

    const { terrain: _old, sightBlocked: _sight, ...map } = composed.map;

    return {
        ...composed,
        map: {
            ...map,
            ...(Object.keys(derived.terrain).length ? { terrain: derived.terrain } : {}),
            ...(derived.sightBlocked.length ? { sightBlocked: derived.sightBlocked } : {}),
        },
    };
}
