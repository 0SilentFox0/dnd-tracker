import type {
    AttackFlowState,
    AttackMode,
    ForcedMode,
    Strike,
} from './flow-types';

import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import type { PredictedAttack } from '@/lib/utils/battle/attack/bonus';

export const isHit = (s: Strike) => s.outcome === 'hit' || s.outcome === 'crit';

export const nextHit = (strikes: Strike[], from: number) =>
    strikes.findIndex((s, i) => i >= from && isHit(s));

export const prevHit = (strikes: Strike[], before: number) => {
    for (let i = before - 1; i >= 0; i -= 1) if (isHit(strikes[i])) return i;

    return -1;
};

export function forcedModeOf(
    p: Pick<PredictedAttack, 'mode' | 'forced' | 'reasons'>
): ForcedMode | undefined {
    if (!p.forced) return undefined;

    const { advantage, disadvantage } = p.reasons;

    if (p.mode === 'advantage')
        return {
            mode: p.mode,
            reason: textRef('battleWizards.flow.forced.advantage', {
                reasons: joinLines(advantage, ', '),
            }),
        };

    if (p.mode === 'disadvantage')
        return {
            mode: p.mode,
            reason: textRef('battleWizards.flow.forced.disadvantage', {
                reasons: joinLines(disadvantage, ', '),
            }),
        };

    return {
        mode: 'normal',
        reason: textRef('battleWizards.flow.forced.cancelled', {
            advantage: joinLines(advantage, ', '),
            disadvantage: joinLines(disadvantage, ', '),
        }),
    };
}

/** server-judged: the roll source is fixed by the first strike; undefined while it is still free to choose */
export function lockedRollSource(
    s: Pick<AttackFlowState, 'strikes' | 'index'>
): 'server' | 'manual' | undefined {
    if (s.index === 0 || s.strikes.length === 0) return undefined;

    return s.strikes[0].d20 === undefined ? 'server' : 'manual';
}

export function strikeMode(
    s: Pick<AttackFlowState, 'mode'>,
    strike: Strike | undefined
): AttackMode {
    return strike?.forced?.mode ?? s.mode;
}

export function effectiveD20(strike: Strike, mode: AttackMode): number {
    const d = strike.d20 ?? 0;

    if (strike.second === undefined || mode === 'normal') return d;

    return mode === 'advantage'
        ? Math.max(d, strike.second)
        : Math.min(d, strike.second);
}
