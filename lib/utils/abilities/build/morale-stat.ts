export const clampMorale = (v: number, cap: number) =>
    Math.max(-cap, Math.min(cap, v));
