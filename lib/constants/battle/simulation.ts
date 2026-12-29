/** Bounds of one run of the battle simulator */
export const SIM_LIMITS = {
    runs: 200,
    rounds: 50,
    timeMs: 60_000,
    /** Moves of one turn, a free repeatable act must end somewhere */
    turnSteps: 12,
} as const;
