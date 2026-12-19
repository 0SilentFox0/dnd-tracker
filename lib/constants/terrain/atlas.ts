export const RELIEF = {
    base: 0.1,
    baseSigma: 32,
    hills: 0.4,
    mount: 1,
    spinePow: 1.5,
    ridgeMix: 0.45,
    canopy: 0.05,
    liftK: 0.04,
    liftSteps: 48,
    zPx: 0.09,
} as const;

export const ATLAS_SHADOW = {
    steps: 20,
    step: 1.6,
    penumbraK: 3,
    bias: 1,
    fadeDist: 32,
    blurRadius: 1.5,
} as const;

export const ATLAS_CANOPY = {
    crownPx: 6.5,
    coniferPx: 4.5,
    jitter: 0.12,
    gap: 0.12,
    gapDark: 0.65,
    edgeNoise: 0.12,
    lo: 0.33,
    hi: 0.52,
    coniferDark: 0.9,
    starK: 0.25,
    jungleMix: 0.4,
    lambertMix: 0.35,
    shadeK: 0.28,
} as const;

// An edge tree has a ring point at `reach` cells whose blurred forest is below `drop` of its own; painted strengths differ per world, so no absolute band.
export const FOREST_EDGE = { reach: 3, drop: 0.6, interior: 0.01 } as const;

export const STAMP_GRADE = { desat: 0.35, mul: 1.06, tintMix: 0.3 } as const;

export const STAMP_LAND_TINT = [0.5, 0.48, 0.3] as const;

// Contact seat of a symbol stamp: AO under the footprint, a soft cast toward SE (NW light) and a ground blend over the sprite's base rows.
export const STAMP_SEAT = { ao: 0.45, cast: 0.5, castX: 0.6, castY: 0.2, edgeDark: 0.6, edgePx: 1.6, fadeLo: 0.76, fadeHi: 0.9, groundMix: 0.45, groundDark: 0.75, fadeA: 0.35 } as const;

export const ATLAS_MASSIF = { lo: 0.25, hi: 0.65, noise: 0.25, mix: 0, warm: 0.3, contrast: 0 } as const;

export const ATLAS_FX = { landBoost: 0.2 } as const;

export const SNOW_LINE = { height: 0.95, snowShift: 0.2 } as const;

export const ATLAS_STAMPS = {
    ridgeCells: 4.8,
    ridgeMinHeight: 0.35,
    ridgeMinMount: 0.2,
    hillCell: 68,
    hillChance: 0.2,
    hillMountMax: 0.2,
} as const;

export const ATLAS_CARPET = {
    overlapX: 0.55,
    overlapY: 0.3,
    jitter: 0.35,
    forest: { lo: 0.35, hi: 0.6 },
    mount: { lo: 0.3, hi: 0.55 },
    treeSize: { edge: 0.8, core: 1, jitter: 0.15 },
    mountSize: { edge: 0.75, core: 1.05, jitter: 0.2 },
    clusterK: 0.6,
    clusterCells: 3,
    maxStamps: 30000,
    scale: 0.65,
    // Weights per layer; a biome whose weights sum below 1 thins out (the remainder draws nothing).
    sets: {
        forest: {
            density: 1,
            grass: { tree: 0.65, pine: 0.35 },
            steppe: { pine: 1 },
            snow: { 'pine-snow': 1 },
            jungle: { 'jungle-tree': 0.6, palm: 0.4 },
            swamp: { 'swamp-tree': 0.5, bush: 0.35 },
            dead: { 'tree-dead': 0.7 },
        },
        mount: { density: 1 },
        hills: { density: 0.5 },
        snow: { density: 0.3 },
        desert: { density: 0.12, weights: { dune: 0.7, rock: 0.15, cactus: 0.15 } },
        badlands: { density: 0.1, weights: { boulder: 0.5, rock: 0.5 } },
        grass: { density: 0.03 },
        crystal: { density: 0.15 },
    },
} as const;

export const ATLAS_LIGHT = [-0.55, -0.83, 0.9] as const;

export const ATLAS_SHADE = { lo: 0.72, hi: 1.3, cast: 0.12, cavity: 0.06, edge: 0.12, vignette: 0.12 } as const;

export const ATLAS_PALETTE = {
    seaDeep: [0.08, 0.15, 0.19],
    seaShallow: [0.17, 0.29, 0.3],
    grass: [0.43, 0.5, 0.21],
    dry: [0.74, 0.6, 0.28],
    rock: [0.56, 0.5, 0.4],
    snow: [0.92, 0.91, 0.86],
    beach: [0.8, 0.68, 0.42],
    coastInk: [0.1, 0.09, 0.07],
    forestDark: [0.13, 0.3, 0.1],
    forestLight: [0.29, 0.46, 0.14],
} as const;

export const ATLAS_CLOUDS = { lo: 0.2, hi: 0.5, noise: 0.45, scale: 44, alpha: 0.94, shadow: 0.22, shadowDx: 7, shadowDy: 9, rim: 3, rimPx: 3, under: 0.84 } as const;

export const ATLAS_GRADE = { desat: 0, warm: 0.09, lift: 0.02, haze: 0.06 } as const;

// The sea keeps the grade it was approved with (772eead98); only land follows ATLAS_GRADE.
export const ATLAS_SEA_GRADE = { desat: 0.12, warm: 0.04, lift: 0.03 } as const;

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

const upper = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(',')})`;

export function atlasDefines(): string {
    const lines: string[] = [];

    for (const [k, v] of Object.entries(RELIEF)) lines.push(`#define RELIEF_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_CANOPY)) lines.push(`#define CANOPY_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_SHADOW)) lines.push(`#define SHADOW_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(STAMP_GRADE)) lines.push(`#define STAMP_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(STAMP_SEAT)) lines.push(`#define SEAT_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_MASSIF)) lines.push(`#define MASSIF_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_SHADE)) lines.push(`#define SHADE_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_CLOUDS)) lines.push(`#define CLOUD_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_FX)) lines.push(`#define FX_${upper(k)} ${f(v)}`);

    lines.push(`#define ATLAS_LIGHT ${vec(ATLAS_LIGHT)}`);

    for (const [k, v] of Object.entries(ATLAS_PALETTE)) lines.push(`#define PAL_${upper(k)} ${vec(v)}`);

    for (const [k, v] of Object.entries(ATLAS_SEA_GRADE)) lines.push(`#define SEA_GRADE_${upper(k)} ${f(v)}`);

    lines.push('#define WAVE_COLOR mix(PAL_SEA_SHALLOW,PAL_SNOW,.5)');

    for (const [k, v] of Object.entries(ATLAS_GRADE)) lines.push(`#define GRADE_${upper(k)} ${f(v)}`);

    return lines.join('\n');
}
