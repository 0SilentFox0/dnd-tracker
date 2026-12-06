export interface UnitBandException {
    reason: string;
    combatBelowMin?: true;
    attackDamage?: true;
}

// slug -> narrow, documented deviation from UNIT_LEVEL_BANDS (canonical numbers kept)
export const UNIT_BAND_EXCEPTIONS: Record<string, UnitBandException> = {
    'shadow-steed': {
        reason: 'A riding horse profile (WS 30, Shadowsteed p255) carries a Ward and magical hooves, which only the level 3 band allows',
        combatBelowMin: true,
    },
};
