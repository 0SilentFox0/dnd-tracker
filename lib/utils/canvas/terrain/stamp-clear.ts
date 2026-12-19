import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { PAINTED_EXTRA_SYMBOLS, WM_CATEGORIES, WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';
import type { TerrainStamp, TerrainStyle } from '@/types/terrain';

const NATURE = new Set(['palm', 'hill', 'tree-dead']);

const CLEARING = new Set<string>([
    ...WORLD_SYMBOLS.filter((c) => !NATURE.has(c)),
    ...WM_CATEGORIES.filter((c) => c !== 'wm-compass'),
    ...PAINTED_EXTRA_SYMBOLS,
]);

// Drops carpet stamps (entries with `f`) whose centre lies inside a placed symbol's footprint; sprites are untouched.
export function clearAroundSymbols<T extends { x: number; y: number; f?: 0 | 1 }>(
    auto: T[],
    stamps: TerrainStamp[],
    style: TerrainStyle,
    size: { w: number; h: number },
    k: number = ATLAS_CARPET.clearK,
): T[] {
    const long = Math.max(size.w, size.h);

    const zones: { x: number; y: number; r2: number }[] = [];

    let maxR = 0;

    for (const s of stamps) {
        const cat = STAMP_CATALOG[style][s.t];

        if (!CLEARING.has(s.t) || !cat) continue;

        const r = ((cat.footprint * long * (s.s / cat.baseScale)) / 2) * k;

        maxR = Math.max(maxR, r);
        zones.push({ x: s.x, y: s.y, r2: r * r });
    }

    if (zones.length === 0 || maxR <= 0) return auto;

    const cell = maxR;

    const key = (cx: number, cy: number) => cx * 73856093 + cy;

    const grid = new Map<number, typeof zones>();

    for (const z of zones) {
        const id = key(Math.floor(z.x / cell), Math.floor(z.y / cell));

        const list = grid.get(id);

        if (list) list.push(z);
        else grid.set(id, [z]);
    }

    const inside = (a: T) => {
        const cx = Math.floor(a.x / cell);

        const cy = Math.floor(a.y / cell);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                for (const z of grid.get(key(cx + dx, cy + dy)) ?? []) {
                    if ((a.x - z.x) ** 2 + (a.y - z.y) ** 2 < z.r2) return true;
                }
            }
        }

        return false;
    };

    return auto.filter((a) => a.f === undefined || !inside(a));
}
