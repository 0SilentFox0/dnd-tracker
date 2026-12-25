export type ArcaneRecoveryPicks = Record<string, number>;

export const pickedLevels = (picks: ArcaneRecoveryPicks): number =>
    Object.entries(picks).reduce((sum, [k, n]) => sum + Number(k) * n, 0);
