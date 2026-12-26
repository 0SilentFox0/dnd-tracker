import { WORLD_BLUR } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type BlurredChannel, createBlurMemo, maskSigma } from '@/lib/utils/terrain/world/blur';

export type Rgb = [number, number, number];

export type BiomeKey = 'desert' | 'snow' | 'jungle' | 'swamp' | 'steppe' | 'badlands' | 'ash' | 'volcanic' | 'savanna' | 'necrotic' | 'cave' | 'glowmoss';

export const GRASS_TINT: Rgb = [0.42, 0.52, 0.28];

/** Ground colour a painted stamp is pulled toward; grass is the fallback when no biome dominates. */
export const BIOME_TINT: Record<BiomeKey, Rgb> = {
    desert: [0.78, 0.62, 0.38],
    snow: [0.82, 0.86, 0.92],
    jungle: [0.25, 0.42, 0.22],
    swamp: [0.36, 0.4, 0.28],
    steppe: [0.6, 0.58, 0.42],
    badlands: [0.62, 0.42, 0.3],
    ash: [0.45, 0.43, 0.42],
    volcanic: [0.35, 0.3, 0.29],
    savanna: [0.62, 0.55, 0.3],
    necrotic: [0.4, 0.37, 0.32],
    cave: [0.32, 0.34, 0.38],
    glowmoss: [0.8, 0.88, 0.55],
};

const BIOMES = Object.keys(BIOME_TINT) as BiomeKey[];

export interface BiomeSample {
    tint: Rgb;
    /** Grass or savanna dominates: autumn-coloured trees are allowed. */
    grassy: boolean;
    weights: Record<BiomeKey, number>;
}

const TINTS = BIOMES.map((k) => BIOME_TINT[k]);

/** Blend of biome tints from per-biome coverage in [0, 1]; the leftover share goes to grass. */
export function biomeTint(weights: Record<BiomeKey, number>): { tint: Rgb; grassy: boolean } {
    let [total, peak, r, g, b] = [0, 0, 0, 0, 0];

    for (let n = 0; n < BIOMES.length; n++) {
        const w = weights[BIOMES[n]];

        const tint = TINTS[n];

        total += w;
        peak = Math.max(peak, w);
        r += tint[0] * w;
        g += tint[1] * w;
        b += tint[2] * w;
    }

    const grass = clamp(1 - peak, 0, 1);

    const sum = grass + total;

    const tint: Rgb = [(GRASS_TINT[0] * grass + r) / sum, (GRASS_TINT[1] * grass + g) / sum, (GRASS_TINT[2] * grass + b) / sum];

    return { tint, grassy: grass + weights.savanna > 0.5 };
}

/** Blurred biome masks in the order the sampler reads them. */
export const biomeFields = (set: MaskSet, blurred: BlurredChannel = createBlurMemo(set)): Float32Array[] =>
    BIOMES.map((k) => blurred(k, maskSigma(WORLD_BLUR[k], set)));

/** Samples the blurred biome masks at a mask pixel (like the blurred targets the base pass reads); null = the biome is nowhere. The returned weights object is reused between calls. */
export function createBiomeSampler(
    { w, h }: { w: number; h: number },
    fields: readonly (Float32Array | null)[],
): (mx: number, my: number) => BiomeSample {
    const weights = {} as Record<BiomeKey, number>;

    return (mx, my) => {
        const i = clamp(Math.floor(my), 0, h - 1) * w + clamp(Math.floor(mx), 0, w - 1);

        for (let n = 0; n < BIOMES.length; n++) weights[BIOMES[n]] = fields[n]?.[i] ?? 0;

        const { tint, grassy } = biomeTint(weights);

        return { weights, tint, grassy };
    };
}
