/** Bounds of the signed effects a table row may carry: a lasting change of a hero, up or down */
export const SIGNED_EFFECT_LIMITS = {
    characteristic: 30,
    move: 3,
    maxWounds: 10,
} as const;

export const SIGNED_EFFECTS_MAX = 3;
