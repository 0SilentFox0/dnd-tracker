import type { Ruleset } from '@/lib/utils/battle/kit';
import { roundsValue } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/fate';
import { fortunePoolOf } from '@/systems/wfrp/rules/percentile/fortune-temp';
import type { WfrpParticipantState } from '@/systems/wfrp/rules/slots';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

type FortuneEffect = Extract<WfrpEffect, { kind: 'wfrpFortune' }>;

export interface FortuneGain {
    pool: 'fortune' | 'fate';
    n: number;
    untilRound?: number;
}

/** Points a successful cast grants the caster; Fate folds into Fortune where it is not its own pool */
export function fortuneGainsOf(
    effects: readonly { kind: string }[] | undefined,
    caster: BattleParticipant,
    cast: { sl: number; round?: number; rules: Ruleset; rng: Rng }
): FortuneGain[] {
    const split = fateSpendsOn(cast.rules);

    return (effects ?? [])
        .filter((e): e is FortuneEffect => e.kind === 'wfrpFortune')
        .map((e) => ({
            pool:
                e.pool === 'fate' && split
                    ? ('fate' as const)
                    : ('fortune' as const),
            n:
                e.gain +
                (e.perSl ? Math.floor(Math.max(0, cast.sl) / e.perSl) : 0),
            ...(e.rounds !== undefined && {
                untilRound:
                    (cast.round ?? 0) + roundsValue(e.rounds, caster, cast.rng),
            }),
        }));
}

/** True when a spell with `onlyAtZero` is cast while the caster still holds Fortune */
export function fortuneGateBlocked(
    caster: BattleParticipant,
    effects: readonly { kind: string }[] | undefined
): boolean {
    return (
        (wfrpState(caster).fortune ?? 0) > 0 &&
        (effects ?? []).some(
            (e) => e.kind === 'wfrpFortune' && (e as FortuneEffect).onlyAtZero
        )
    );
}

/** State patch that adds the gains on top of `base` (the caster's pools after this cast's own spending) */
export function applyFortuneGains(
    p: BattleParticipant,
    base: Partial<WfrpParticipantState>,
    gains: readonly FortuneGain[]
): Partial<WfrpParticipantState> {
    const patch = { ...base };

    const temp = [...(wfrpState(p).fortuneTemp ?? [])];

    for (const g of gains) {
        const current = patch[g.pool] ?? fortunePoolOf(p, g.pool);

        patch[g.pool] = current + g.n;

        if (g.untilRound !== undefined)
            temp.push({ pool: g.pool, n: g.n, untilRound: g.untilRound });
    }

    if (temp.length > (wfrpState(p).fortuneTemp?.length ?? 0))
        patch.fortuneTemp = temp;

    return patch;
}
