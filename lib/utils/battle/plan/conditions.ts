import type { PlanFrame } from './events';
import { whoMatches } from './subjects';

import { isUp } from '@/lib/utils/battle/participant/state';
import { hpRatio } from '@/lib/utils/battle/view/health';
import type { PlanCondition } from '@/types/battle-plan';

function holds(cond: PlanCondition, after: PlanFrame): boolean {
    switch (cond.type) {
        case 'roundAtLeast':
            return after.round >= cond.n;
        case 'alive': {
            const p = after.participants.find(
                (x) => x.basicInfo.id === cond.participantId
            );

            return !!p && isUp(p);
        }
        case 'hpBelow':
        case 'hpAbove': {
            const set = after.participants.filter((p) =>
                whoMatches(cond.who, p)
            );

            const test = (p: (typeof set)[number]) =>
                cond.type === 'hpBelow'
                    ? hpRatio(p) * 100 < cond.percent
                    : hpRatio(p) * 100 > cond.percent;

            if (set.length === 0) return false;

            return cond.all ? set.every(test) : set.some(test);
        }
    }
}

export const conditionsHold = (
    conds: PlanCondition[],
    after: PlanFrame
): boolean => conds.every((c) => holds(c, after));
