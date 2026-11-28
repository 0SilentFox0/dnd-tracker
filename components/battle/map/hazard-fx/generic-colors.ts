export type Rgb = [number, number, number];

export const HAZARD_GENERIC_COLORS: Record<string, Rgb> = {
    radiant: [1, 0.85, 0.35],
    thunder: [0.5, 0.45, 1],
    force: [0.85, 0.25, 0.85],
    psychic: [1, 0.45, 0.72],
    bludgeoning: [0.55, 0.08, 0.08],
    piercing: [0.55, 0.08, 0.08],
    slashing: [0.55, 0.08, 0.08],
    bleed: [0.55, 0.08, 0.08],
};

export const DEFAULT_GENERIC_COLOR: Rgb = [1, 0.55, 0.15];

export const genericColorsOf = (types: string[]): Rgb[] =>
    types.map((t) => HAZARD_GENERIC_COLORS[t] ?? DEFAULT_GENERIC_COLOR);
