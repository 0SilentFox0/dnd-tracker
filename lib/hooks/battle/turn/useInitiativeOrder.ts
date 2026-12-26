'use client';

import { useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { moveId } from '@/lib/utils/battle/turn/move-id';

/** `ids` is the server order of one set of participants: it shows until the DM moves somebody */
export function useInitiativeOrder(ids: string[]) {
    const [draft, setDraft] = useState<string[] | null>(null);

    const differs = (order: string[]) => order.some((id, i) => id !== ids[i]);

    const order = draft ?? ids;

    return {
        order,
        move: (id: string, toIndex: number) =>
            setDraft((d) => {
                const next = moveId(d ?? ids, id, toIndex);

                return differs(next) ? next : null;
            }),
        isChanged: differs(order),
    };
}

export function useTrackReorder(): ((order: string[]) => void) | undefined {
    const { viewer, battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    if (!viewer.isDM || battle.status !== BattleStatus.ACTIVE) return undefined;

    return (order) => actions.initiativeReorder.mutate({ order });
}
