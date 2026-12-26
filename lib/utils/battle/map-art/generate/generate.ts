import { connectivityPass } from './passes/connectivity';
import { ambientFor, lightPass } from './passes/light';
import { scatterPass } from './passes/scatter';
import { sitePass } from './passes/site';
import { terrainPass } from './passes/terrain';
import { waterRoadPass } from './passes/water-road';
import { BIOMES } from './biomes';
import { createDraft, draftToScene } from './draft';
import type { GenParams } from './types';
import { validateGenParams } from './validate';

import { clipScene, type MapDims } from '@/lib/utils/battle/map-art/scene';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MapArtScene } from '@/types/maps/battle-map';

export function generateOpenMap(params: GenParams, dims: MapDims): MapArtScene {
    if (validateGenParams(params, dims).length) throw new Error('invalid gen params');

    const biome = BIOMES[params.biome];

    const rnd = mulberry32(params.seed >>> 0);

    const d = createDraft(dims);

    terrainPass(d, params, biome, rnd);
    waterRoadPass(d, params, biome, rnd);
    sitePass(d, params, biome, rnd);
    scatterPass(d, params, biome, rnd);
    connectivityPass(d, params, biome, rnd);

    d.stamps = d.stamps
        .toSorted((a, b) => a.y - b.y || a.x - b.x)
        .map((s, i) => ({ ...s, z: i + 1 }));

    lightPass(d, params, biome, rnd);

    return clipScene(draftToScene(d, ambientFor(params, biome)), dims);
}
