import { useState } from 'react';

import { postponePlanItem, usePostponedPlanItems } from './planPostponed';
import { useBattlePlan } from './useBattlePlan';
import { usePlanRoster } from './usePlanRoster';

import { describeTrigger } from '@/lib/utils/battle/plan/describe';
import type { PendingPlanItem, PlanTrigger } from '@/types/battle-plan';
import type { TextRef } from '@/types/text';

export interface PlanPendingCurrent {
    item: PendingPlanItem;
    trigger: PlanTrigger;
    summary: { when: TextRef; actions: TextRef[] };
    checked: boolean[];
}

export function usePlanPendingQueue(campaignId: string, battleId: string) {
    const { plan, pending, resolve } = useBattlePlan(campaignId, battleId);

    const { nameOf } = usePlanRoster(campaignId, battleId, {
        loadNames: false,
    });

    const later = usePostponedPlanItems(battleId);

    const [off, setOff] = useState<{ itemId: string; indexes: number[] }>({
        itemId: '',
        indexes: [],
    });

    const item = pending.find(
        (p) =>
            !later.includes(p.id) &&
            plan?.triggers.some((t) => t.id === p.triggerId)
    );

    const trigger = item && plan?.triggers.find((t) => t.id === item.triggerId);

    const offIndexes = item && off.itemId === item.id ? off.indexes : [];

    const current: PlanPendingCurrent | null =
        item && trigger
            ? {
                  item,
                  trigger,
                  summary: describeTrigger(trigger, nameOf),
                  checked: trigger.actions.map(
                      (_, i) => !offIndexes.includes(i)
                  ),
              }
            : null;

    const toggle = (index: number) => {
        if (!item) return;

        setOff({
            itemId: item.id,
            indexes: offIndexes.includes(index)
                ? offIndexes.filter((i) => i !== index)
                : [...offIndexes, index],
        });
    };

    const apply = () => {
        if (!current) return;

        const picked = current.checked.flatMap((on, i) => (on ? [i] : []));

        resolve.mutate({
            itemId: current.item.id,
            apply:
                picked.length === current.checked.length
                    ? 'all'
                    : picked.length === 0
                      ? 'none'
                      : picked,
        });
    };

    const skip = () => {
        if (current) resolve.mutate({ itemId: current.item.id, apply: 'none' });
    };

    const postpone = () => {
        if (item) postponePlanItem(battleId, item.id);
    };

    return {
        current,
        queued: pending.length,
        isPending: resolve.isPending,
        toggle,
        apply,
        skip,
        postpone,
    };
}
