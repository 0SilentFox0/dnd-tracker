import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type ScaleOwner = 'heroes' | 'units';

export interface ScaleRow {
    characteristics?: unknown;
    resources?: unknown;
}

/** Thresholds of the campaign scales as passive abilities */
export function scaleAbilities(
    _rules: Pick<Ruleset, 'scales'>,
    _who: ScaleOwner
): ResolvedAbility[] {
    return [];
}

/** Puts the scales of the row on the participant; call before `bakePassives` */
export function withScales(
    p: BattleParticipant,
    _row: ScaleRow,
    _rules: Pick<Ruleset, 'scales'>,
    _who: ScaleOwner
): BattleParticipant {
    return p;
}
