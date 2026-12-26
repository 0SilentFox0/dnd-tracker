import { BIOMES } from '../biomes';
import { createDraft, type GenDraft } from '../draft';
import { passableComponents } from '../passes/connectivity';
import { stampFootprint } from '../place';
import { GEN_DEFAULTS, type GenParams } from '../types';

import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { stampCells } from '@/lib/utils/battle/map-art/stamps/cells';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { MapArtScene } from '@/types/maps/battle-map';

export const params = (over: Partial<GenParams> = {}): GenParams => ({
    ...GEN_DEFAULTS,
    ...over,
});

export const draftOf = (cols: number, rows: number): GenDraft =>
    createDraft({ cols, rows });

export const rngFor = (p: GenParams) => mulberry32(p.seed >>> 0);

export const biomeOf = (p: GenParams) => BIOMES[p.biome];

export const footprintOf = stampFootprint;

export const sceneComponents = (scene: MapArtScene, dims: MapDims): string[][] =>
    passableComponents(
        { ...createDraft(dims), walls: scene.walls, openings: scene.openings },
        stampCells(scene.stamps, dims).blocked
    );
