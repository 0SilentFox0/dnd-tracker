import type { CareerState } from '@/systems/wfrp/rules/careers/state';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import {
    burdenOfPower,
    effectiveStatus,
    hardlyWorkingCoins,
    regainStanding,
} from '@/systems/wfrp/rules/downtime/career-duty';
import type {
    Ctx,
    Duty,
    PeriodHero,
    PeriodInput,
} from '@/systems/wfrp/rules/downtime/plan-period/types';
import type { Ailment } from '@/systems/wfrp/rules/downtime/types';
import { editionOf } from '@/systems/wfrp/rules/edition/read';

export const markOf = ({
    careerId,
    tier,
    ticks,
    standingLoss,
}: CareerState) => ({
    careerId,
    tier,
    ticks,
    ...(standingLoss ? { standingLoss } : {}),
});

/** Income regains Standing; skipping it is Hardly Working, plus Burdens of Power at the top level (p196, p199) */
export function careerDuty(
    h: PeriodHero,
    earned: number,
    input: PeriodInput,
    slModel: ReturnType<typeof editionOf>['slModel']
): Duty {
    if (!h.career && !h.status) return {};

    if (earned > 0 && h.career) {
        let state = h.career.state;

        for (let i = 0; i < earned; i++) state = regainStanding(state);

        return state === h.career.state ? {} : { career: state };
    }

    if (earned > 0) return {};

    const status = effectiveStatus(h.status, h.career?.state.standingLoss);

    const duty: Duty = {
        coins: hardlyWorkingCoins(status),
        hardlyWorking: true,
    };

    if (!h.career || h.career.state.tier !== 4) return duty;

    const burden = burdenOfPower(
        h.career,
        foldCharacteristics(h.characteristics, input.rules),
        input.rng,
        slModel
    );

    return { ...duty, career: burden.state, burden: burden.result };
}

export function reduceNearest(ailments: Ailment[], days: number): Ailment[] {
    if (days <= 0 || ailments.length === 0) return ailments;

    const nearest = ailments.reduce((best, a) =>
        a.daysLeft < best.daysLeft ? a : best
    );

    return ailments.map((a) =>
        a === nearest ? { ...a, daysLeft: a.daysLeft - days } : a
    );
}

export function dutyOf(h: PeriodHero, ctx: Ctx, incapacitated: boolean): Duty {
    if (!ctx.canon || h.resources.dead || incapacitated) return {};

    const earned = (ctx.outcomes.get(h.id) ?? []).filter(
        (o) => o.summary?.kind === 'earn' && o.summary.test
    ).length;

    return careerDuty(h, earned, ctx.input, ctx.edition.slModel);
}
