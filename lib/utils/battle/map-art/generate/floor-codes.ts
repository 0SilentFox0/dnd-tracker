import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';

// tile art that is a scene (islands) or has a hard seam or a cross at the tile junction, so it looks wrong when tiled over a region
const NOT_SEAMLESS = new Set([
    'water-deep-1',
    'water-shallow-2',
    'water-shallow-3',
    'tall-grass-2',
    'dirt-2',
    'dirt-path-3',
    'ice-1',
    'ice-3',
    'dirt-1',
    'mud-3',
    'snow-2',
    'gravel-1',
]);

// families are plain [a-z-] literals, safe to embed in a RegExp
export function floorCodes(family: string): number[] {
    const numbered = new RegExp(`^${family}-\\d+$`);

    return FLOOR_MATERIALS.filter(
        (m) =>
            (m.key === family || numbered.test(m.key)) &&
            !NOT_SEAMLESS.has(m.key)
    )
        .map((m) => m.code)
        .sort((a, b) => a - b);
}
