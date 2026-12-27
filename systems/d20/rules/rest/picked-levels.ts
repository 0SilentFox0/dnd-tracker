export type ArcaneRecoveryPicks = Record<string, number>;

/** The only pick of a hero who pays with mana */
export const MANA_PICK = 'mana';

export const pickedLevels = (picks: ArcaneRecoveryPicks): number =>
    // a key is a slot level, or "level:spell" of a prepared copy
    Object.entries(picks).reduce((sum, [k, n]) => sum + parseInt(k, 10) * n, 0);
