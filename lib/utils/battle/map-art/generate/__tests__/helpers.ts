import { BIOMES } from '../biomes';
import { createDraft, type GenDraft } from '../draft';
import { passableComponents } from '../passes/connectivity';
import { footprintKeys, type StampRot } from '../place';
import { GEN_DEFAULTS, type GenParams } from '../types';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MapArtScene, MapArtStamp } from '@/types/battle-map';

export const params = (over: Partial<GenParams> = {}): GenParams => ({
    ...GEN_DEFAULTS,
    ...over,
});

export const draftOf = (cols: number, rows: number): GenDraft =>
    createDraft({ cols, rows });

export const rngFor = (p: GenParams) => mulberry32(p.seed >>> 0);

export const biomeOf = (p: GenParams) => BIOMES[p.biome];

export function footprintOf(s: MapArtStamp): string[] {
    const def = stampDef(s.asset);

    if (!def) throw new Error(`unknown ${s.asset}`);

    const turned = s.rot === 90 || s.rot === 270;

    const cols = turned ? def.rows : def.cols;

    const rows = turned ? def.cols : def.rows;

    return footprintKeys(
        def,
        Math.round(s.x / UNIT - cols / 2),
        Math.round(s.y / UNIT - rows / 2),
        s.rot as StampRot
    );
}

export const sceneComponents = (scene: MapArtScene, dims: MapDims): string[][] =>
    passableComponents(
        { ...createDraft(dims), walls: scene.walls, openings: scene.openings },
        stampCells(scene.stamps, dims).blocked
    );
