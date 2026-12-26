import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { bakedBackgroundSpan } from '@/lib/utils/battle/map-art/bake-size';
import { deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { ambientLevelOf, artLightsToMapLights } from '@/lib/utils/battle/map-art/dynamic-light';
import type { MapArtScene } from '@/types/maps/battle-map';

export function composeArtSave(input: {
    save: BattleMapSaveInput;
    scene: MapArtScene;
    bakedUrl?: string;
}): BattleMapSaveInput {
    const { save, scene, bakedUrl } = input;

    const { walls, bars, doors, blocked, sightBlocked } = deriveMechanics(
        scene,
        save.map
    );

    const {
        blocked: _blocked,
        sightBlocked: _sightBlocked,
        ...rest
    } = save.map;

    const {
        lights: _lights,
        ambientLight: _ambient,
        ...withoutLight
    } = rest;

    const { gridOffset: _offset, ...noOffset } = withoutLight;

    const ambientLight = ambientLevelOf(scene.ambient.darkness);

    const lights = artLightsToMapLights(scene.lights, save.map);

    const map = {
        ...(bakedUrl ? noOffset : withoutLight),
        doors,
        ...(lights.length ? { lights } : {}),
        ...(ambientLight ? { ambientLight } : {}),
        ...(blocked.length ? { blocked } : {}),
        ...(sightBlocked.length ? { sightBlocked } : {}),
        ...(bakedUrl
            ? {
                  background: bakedUrl,
                  ...bakedBackgroundSpan(save.map),
                  artBaked: true as const,
              }
            : {}),
    };

    return { ...save, map, walls, bars };
}
