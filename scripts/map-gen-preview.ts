// usage: pnpm exec tsx scripts/map-gen-preview.ts <biome> <seed> <cols> <rows> [water] [road] [camp|village] [density] [time]
import { floorMaterial } from '@/lib/constants/map-art/materials';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { type GenBiome, type GenDensity, generateOpenMap, type GenSite, type GenTimeOfDay } from '@/lib/utils/battle/map-art/generate';
import { BIOMES } from '@/lib/utils/battle/map-art/generate/biomes';
import { stampFootprint } from '@/lib/utils/battle/map-art/generate/place';

const [biome = 'forest', seed = '1', cols = '40', rows = '30', ...flags] = process.argv.slice(2);

const has = (f: string) => flags.includes(f);

const density = (['sparse', 'dense'].find(has) ?? 'normal') as GenDensity;

const timeOfDay = (['dusk', 'night'].find(has) ?? 'day') as GenTimeOfDay;

const dims = { cols: Number(cols), rows: Number(rows), gridType: 'square' as const };

const scene = generateOpenMap(
    { biome: biome as GenBiome, site: (['camp', 'village'].find(has) ?? 'none') as GenSite, seed: Number(seed), density, water: has('water'), road: has('road'), timeOfDay },
    dims
);

const chunks = decodeFloors(scene.floors);

const grid: string[][] = Array.from({ length: dims.rows }, (_, y) =>
    Array.from({ length: dims.cols }, (_, x) => {
        const code = chunks[`${Math.floor(x / 16)}:${Math.floor(y / 16)}`]?.[(y % 16) * 16 + (x % 16)];

        const key = (code ? floorMaterial(code)?.key : undefined) ?? '';

        if (key.startsWith('water-deep')) return '~';

        if (key.startsWith('water-shallow')) return '-';

        if (key.startsWith(BIOMES[biome as GenBiome].roadFamily)) return '=';

        return '.';
    })
);

for (const s of scene.stamps) {
    const ch = s.asset.startsWith('tree') ? 'T' : s.asset === 'bush' ? 'b' : 'o';

    for (const k of stampFootprint(s)) {
        const { x, y } = parseCellKey(k);

        if (grid[y]?.[x] !== undefined) grid[y][x] = ch;
    }
}

for (const k of Object.keys(scene.walls)) {
    const [x, y, side] = k.split(':');

    grid[Number(y)][Number(x)] = k in scene.openings ? '+' : side === 'e' ? '|' : '_';
}

for (const l of scene.lights) grid[Math.floor(l.y / UNIT)][Math.floor(l.x / UNIT)] = '*';

console.log(grid.map((r) => r.join('')).join('\n'));
console.log(`stamps ${scene.stamps.length}, lights ${scene.lights.length}, ambient ${JSON.stringify(scene.ambient)}`);
