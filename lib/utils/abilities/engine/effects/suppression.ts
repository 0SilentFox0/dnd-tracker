import { liveActiveEffects } from './zone-effects';

import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { effectName } from '@/lib/utils/battle/common/terms';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const SUPPRESSION_TYPE = 'magicSuppression';

type DamageBonus = Extract<StaticEffect, { kind: 'damageBonus' }>;

export type SuppressionAura = DamageBonus & {
    filter: { kind: 'magic'; school: string };
    percent: number;
};

/** A negative school-filtered magic `damageBonus` on an enemy-aimed aura marks enemies instead of changing their damage. */
export const isSuppressionAura = (e: StaticEffect): e is SuppressionAura =>
    e.kind === 'damageBonus' &&
    e.filter.kind === 'magic' &&
    !!e.filter.school &&
    e.flat === undefined &&
    typeof e.percent === 'number' &&
    e.percent < 0;

export const suppressionMark = (
    e: SuppressionAura
): ActiveEffect['effects'][number] => ({
    type: SUPPRESSION_TYPE,
    value: -e.percent,
    isPercentage: true,
    damageType: e.filter.school,
});

export interface Suppression {
    percent: number;
    label: LogLine;
}

/** The strongest mark of the caster's school; marks of other schools, levels and orcs never stack. */
export function suppressionOf(
    caster: BattleParticipant,
    participants: BattleParticipant[],
    school: string | null | undefined
): Suppression | null {
    if (!school) return null;

    let best: Suppression | null = null;

    for (const e of liveActiveEffects(caster, participants)) {
        if (e.suppressedUntil !== undefined) continue;

        for (const m of e.effects)
            if (
                m.type === SUPPRESSION_TYPE &&
                m.damageType === school &&
                m.value > (best?.percent ?? 0)
            )
                best = { percent: m.value, label: effectName(e) };
    }

    return best;
}
