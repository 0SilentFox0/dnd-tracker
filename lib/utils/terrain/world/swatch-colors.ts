import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import { hexToRgb } from '@/lib/utils/terrain/color';
import type { TerrainStyle } from '@/types/maps/terrain';

const COLORS: Record<WorldSwatchId, string> = {
    grass: '#7d9450',
    desert: '#d3ac68',
    snow: '#e3e8ec',
    swamp: '#6a6a42',
    jungle: '#4b7038',
    savanna: '#b9a35c',
    volcanic: '#4d423d',
    badlands: '#b1764b',
    ash: '#85807a',
    steppe: '#a8a06a',
    glowmoss: '#3f8d70',
    crystal: '#8f8fc4',
    necrotic: '#56504f',
    cave: '#4c5358',
    shallow: '#79b3b4',
    deep: '#24506f',
    ice: '#bcd8e6',
    cursed: '#3d5a40',
    lagoon: '#3faea6',
    sea: '#3b7590',
    'shape-land': '#7d9450',
    'shape-sea': '#3b7590',
    blizzard: '#d5e2ea',
    hell: '#a8421f',
    fog: '#b7bab4',
    storm: '#55606e',
    sandstorm: '#c9a263',
    arcane: '#8262b8',
    cloud: '#ccd3d6',
    forest: '#4a6b36',
    mount: '#8b8178',
    hills: '#93935c',
    'road-tract': '#a3835a',
    'road-trail': '#8b6b44',
    river: '#4d87a0',
};

const PAPER = [222, 205, 166] as const;

/** What a world tile shows while its picture is being drawn or cannot be: never an empty square. */
export function worldSwatchColor(id: WorldSwatchId, style: TerrainStyle): string {
    if (style === 'color') return COLORS[id];

    const [r, g, b] = hexToRgb(COLORS[id]).map((v, i) => Math.round(v * 0.4 + PAPER[i] * 0.6));

    return `rgb(${r} ${g} ${b})`;
}
