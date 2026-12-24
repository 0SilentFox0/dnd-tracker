import type { WorldChannel, WorldScale } from '@/lib/constants/terrain/world-channels';
import { bilerp } from '@/lib/utils/common/bilerp';
import { clamp } from '@/lib/utils/common/clamp';
import { smoothstep } from '@/lib/utils/common/easing';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import type { ChannelMasks } from '@/lib/utils/terrain/generate/world/channel-masks';
import { fbm, type Grid, SEA_LEVEL, valueNoise } from '@/lib/utils/terrain/generate/world/heightmap';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import type { MaterialId } from '@/types/terrain';

const FINE_AMPLITUDE = 0.012;

const COAST_AMPLITUDE = 0.03;

const LAKE_MIN_DEPTH = 0.03;

const HILLS_GAIN = 0.8;

const HILLS_MOUNT_CUTOFF = 200;

const BIOME_CHANNELS: Partial<Record<MaterialId, readonly (readonly [WorldChannel, number])[]>> = {
    desert: [['desert', 255]],
    badlands: [['badlands', 255]],
    snow: [['snow', 255]],
    tundra: [['steppe', 255]],
    'forest-floor': [['forest', 255]],
    jungle: [['jungle', 255], ['forest', 200]],
    swamp: [['swamp', 255], ['forest', 90]],
    savanna: [['savanna', 255]],
    volcanic: [['volcanic', 255], ['mount', 255]],
    'mountain-rock': [['mount', 255]],
};

const NO_CHANNELS = [] as const;

/** What the generator worked out on its coarse grid. */
export interface LandFields {
    heights: Float32Array;
    volcano: Float32Array;
    temperature: Float32Array;
    moisture: Float32Array;
    lakeDepth: Float32Array;
}

interface LandOptions {
    grid: Grid;
    seed: number;
    params: WorldParams;
    worldScale: WorldScale;
}

function sampler(data: Float32Array, grid: Grid) {
    return (u: number, v: number): number => {
        const x = clamp(u * grid.w - 0.5, 0, grid.w - 1.001);

        const y = clamp(v * grid.h - 0.5, 0, grid.h - 1.001);

        const x0 = Math.floor(x);

        const y0 = Math.floor(y);

        const i = y0 * grid.w + x0;

        return bilerp(data[i], data[i + 1], data[i + grid.w], data[i + grid.w + 1], x - x0, y - y0);
    };
}

const ROWS_PER_STEP = 16;

/** Paints the coast, the biomes, the mountains and the hills; yields every few rows. */
export function* paintLand(out: ChannelMasks, fields: LandFields, { grid, seed, params, worldScale }: LandOptions): Generator<void, void> {
    const { masks, read, write } = out;

    const hAt = sampler(fields.heights, grid);

    const tAt = sampler(fields.temperature, grid);

    const mAt = sampler(fields.moisture, grid);

    const vAt = sampler(fields.volcano, grid);

    const lakeAt = sampler(fields.lakeDepth, grid);

    const fine = valueNoise(seed + 909);

    const coastNoise = valueNoise(seed + 919);

    const warpPx = Math.max(masks.w, masks.h) / 170;

    const warpNoise = valueNoise(seed + 1313);

    const ridgeNoise = valueNoise(seed + 77);

    const blizzardNoise = valueNoise(seed + 78);

    for (let y = 0; y < masks.h; y++) {
        if (y % ROWS_PER_STEP === 0) yield;

        for (let x = 0; x < masks.w; x++) {
            const u = (x + 0.5) / masks.w;

            const v = (y + 0.5) / masks.h;

            const px = y * masks.w + x;

            const h = hAt(u, v) + (fbm(fine, u * 60 * worldScale, v * 60 * worldScale, 2, 0.5) - 0.5) * FINE_AMPLITUDE * 2;

            const hCoast = h + (fbm(coastNoise, u * 220 * worldScale, v * 220 * worldScale, 3, 0.55) - 0.5) * COAST_AMPLITUDE * 2;

            if (hCoast <= SEA_LEVEL || lakeAt(u, v) > LAKE_MIN_DEPTH) continue;

            write(px, 'land', 255);

            const wu = u + ((fbm(warpNoise, u * 40, v * 40, 2, 0.5) - 0.5) * 2 * warpPx) / masks.w;

            const wv = v + ((fbm(warpNoise, u * 40 + 50, v * 40 + 50, 2, 0.5) - 0.5) * 2 * warpPx) / masks.h;

            const vol = vAt(wu, wv);

            const biome = classifyLand(h, tAt(wu, wv), mAt(wu, wv), vol > 0.5, params);

            for (const [channel, value] of BIOME_CHANNELS[biome] ?? NO_CHANNELS) write(px, channel, value);

            if (vol > 0.18 && vol <= 0.5) write(px, 'ash', 255);

            const ridge = 1 - Math.abs(fbm(ridgeNoise, u * 7 * worldScale + 40, v * 7 * worldScale + 11, 4, 0.5) - 0.5) * 2;

            const ridgeMount = 255 * smoothstep(SEA_LEVEL + 0.08, SEA_LEVEL + 0.18, h) * smoothstep(0.94, 0.99, ridge);

            write(px, 'mount', Math.round(Math.max(read(px, 'mount'), ridgeMount)));

            const snow = read(px, 'snow');

            write(px, 'blizzard', Math.round(snow * smoothstep(0.4, 0.6, fbm(blizzardNoise, u * 5 + 9, v * 5, 3, 0.5))));

            write(px, 'forest', Math.round(read(px, 'forest') * (1 - read(px, 'mount') / 255)));

            const mountNow = read(px, 'mount');

            if (mountNow <= HILLS_MOUNT_CUTOFF) {
                write(px, 'hills', Math.round(255 * smoothstep(SEA_LEVEL + 0.04, SEA_LEVEL + 0.12, h) * (1 - mountNow / 255) * HILLS_GAIN));
            }
        }
    }
}
