import { sumCoins } from '@/systems/wfrpdowntime/rules/plan-period/endeavours';
import type {
    Ctx,
    Duty,
    Finish,
    PlannedHero,
} from '@/systems/wfrpdowntime/rules/plan-period/types';
import type {
    Ailment,
    DowntimeState,
    PeriodSnapshot,
    PeriodSummary,
} from '@/systems/wfrpdowntime/rules/types';
import type { CharacterResources } from '@/types/characters/state';

export function snapshotAfter(
    resources: CharacterResources,
    ailments: Ailment[],
    training: DowntimeState['training'],
    duty: Duty
): PeriodSnapshot['after'] {
    return {
        ...(resources.hp !== undefined ? { hp: resources.hp } : {}),
        ailmentIds: ailments.map((a) => a.id),
        ...(training ? { training } : {}),
        ...(duty.career
            ? {
                  career: {
                      careerId: duty.career.careerId,
                      tier: duty.career.tier,
                      ...(duty.career.standingLoss
                          ? { standingLoss: duty.career.standingLoss }
                          : {}),
                  },
              }
            : {}),
    };
}

export function finishHero(
    ctx: Ctx,
    { h, prev, duty, before }: Finish,
    resources: CharacterResources,
    ailments: Ailment[],
    summary: PeriodSummary
): PlannedHero {
    const { input, canon, outcomes } = ctx;

    const training =
        outcomes
            .get(h.id)
            ?.map((o) => o.result.training)
            .findLast(Boolean) ?? prev.training;

    const coins = canon
        ? (sumCoins(outcomes.get(h.id) ?? []) ?? duty.coins)
        : summary.endeavour?.coins;

    const snapshot: PeriodSnapshot = {
        id: input.periodId,
        at: input.now,
        days: input.days,
        before,
        after: snapshotAfter(resources, ailments, training, duty),
        ...(coins ? { coins } : {}),
        summary,
    };

    const downtime: DowntimeState = {
        ...prev,
        ailments,
        ...(training ? { training } : {}),
        lastPeriod: snapshot,
    };

    return {
        id: h.id,
        resources,
        characteristics: {
            ...h.characteristics,
            downtime,
            ...(duty.career ? { career: duty.career } : {}),
        },
        ...(coins ? { coins } : {}),
        summary,
    };
}
