export const RELIEF = {
    base: 0.12,
    baseSigma: 32,
    hills: 0.22,
    mount: 1,
    spinePow: 1.5,
    ridgeMix: 0.45,
    canopy: 0.05,
    liftK: 0.04,
    zPx: 0.06,
} as const;

export const ATLAS_LIGHT = [-0.55, -0.83, 0.9] as const;

export const ATLAS_PALETTE = {
    seaDeep: [0.09, 0.16, 0.19],
    seaShallow: [0.2, 0.32, 0.33],
    grass: [0.38, 0.42, 0.24],
    dry: [0.58, 0.52, 0.33],
    rock: [0.42, 0.39, 0.35],
    snow: [0.9, 0.92, 0.93],
    beach: [0.72, 0.66, 0.5],
    coastInk: [0.1, 0.09, 0.07],
    forestDark: [0.1, 0.16, 0.08],
    forestLight: [0.27, 0.33, 0.15],
} as const;

export const ATLAS_GRADE = { desat: 0.18, warm: 0.04, lift: 0.03, haze: 0.25 } as const;

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

const upper = (s: string): string => s.replace(/([A-Z])/g, '_$1').toUpperCase();

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(',')})`;

export function atlasDefines(): string {
    const lines: string[] = [];

    for (const [k, v] of Object.entries(RELIEF)) lines.push(`#define RELIEF_${upper(k)} ${f(v)}`);

    lines.push(`#define ATLAS_LIGHT ${vec(ATLAS_LIGHT)}`);

    for (const [k, v] of Object.entries(ATLAS_PALETTE)) lines.push(`#define PAL_${upper(k)} ${vec(v)}`);

    for (const [k, v] of Object.entries(ATLAS_GRADE)) lines.push(`#define GRADE_${upper(k)} ${f(v)}`);

    return lines.join('\n');
}
