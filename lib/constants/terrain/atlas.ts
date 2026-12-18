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
    gapDark: 0.5,
    edgeNoise: 0.12,
    lo: 0.33,
    hi: 0.52,
    coniferDark: 0.8,
    starK: 0.25,
    jungleMix: 0.4,
    lambertMix: 0.35,
    shadeK: 0.28,
} as const;

// Swamp plateaus at ~0.35 and jungle at ~0.78 of the blurred forest mask: the band must start above the first.
export const FOREST_EDGE = { lo: 0.4, hi: 0.62, interior: 0.02 } as const;

export const STAMP_GRADE = { desat: 0.45, mul: 0.82, tintMix: 0.25 } as const;

export const ATLAS_MASSIF = { lo: 0.25, hi: 0.65, noise: 0.25, mix: 0.75, warm: 0.3, contrast: 0.7 } as const;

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

export const ATLAS_LIGHT = [-0.55, -0.83, 0.9] as const;

export const ATLAS_PALETTE = {
    seaDeep: [0.08, 0.15, 0.19],
    seaShallow: [0.17, 0.29, 0.3],
    grass: [0.37, 0.39, 0.19],
    dry: [0.52, 0.46, 0.28],
    rock: [0.36, 0.34, 0.3],
    snow: [0.72, 0.74, 0.76],
    beach: [0.5, 0.45, 0.32],
    coastInk: [0.1, 0.09, 0.07],
    forestDark: [0.07, 0.11, 0.06],
    forestLight: [0.2, 0.25, 0.11],
} as const;

export const ATLAS_GRADE = { desat: 0.12, warm: 0.04, lift: 0.03, haze: 0.06 } as const;

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

const upper = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(',')})`;

export function atlasDefines(): string {
    const lines: string[] = [];

    for (const [k, v] of Object.entries(RELIEF)) lines.push(`#define RELIEF_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_CANOPY)) lines.push(`#define CANOPY_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_SHADOW)) lines.push(`#define SHADOW_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(STAMP_GRADE)) lines.push(`#define STAMP_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_MASSIF)) lines.push(`#define MASSIF_${upper(k)} ${f(v)}`);

    for (const [k, v] of Object.entries(ATLAS_FX)) lines.push(`#define FX_${upper(k)} ${f(v)}`);

    lines.push(`#define ATLAS_LIGHT ${vec(ATLAS_LIGHT)}`);

    for (const [k, v] of Object.entries(ATLAS_PALETTE)) lines.push(`#define PAL_${upper(k)} ${vec(v)}`);

    for (const [k, v] of Object.entries(ATLAS_GRADE)) lines.push(`#define GRADE_${upper(k)} ${f(v)}`);

    return lines.join('\n');
}
