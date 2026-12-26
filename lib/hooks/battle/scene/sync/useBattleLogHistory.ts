'use client';

import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getBattleEvents } from '@/lib/api/battles';
import { battleQueryKey } from '@/lib/hooks/battles';
import { prependBattleLog } from '@/lib/utils/battle/client/apply-delta';
import type { BattleScene } from '@/types/api';
import type { BattleAction } from '@/types/battle/actions';

const FIRST_EVENT_SEQ = 1;

export type BattleLogHistory = ReturnType<typeof useBattleLogHistory>;

export function useBattleLogHistory(
    campaignId: string,
    battleId: string,
    battleLog: BattleAction[] | undefined
) {
    const queryClient = useQueryClient();

    const oldest = battleLog?.[0]?.actionIndex;

    const [exhaustedAt, setExhaustedAt] = useState<number | null>(null);

    const mutation = useMutation({
        mutationFn: (before: number) =>
            getBattleEvents(campaignId, battleId, { before }),
        onSuccess: (page, before) => {
            queryClient.setQueryData<BattleScene>(
                battleQueryKey(campaignId, battleId),
                (cached) =>
                    cached ? prependBattleLog(cached, page.events) : cached
            );

            if (!page.hasMore)
                setExhaustedAt(page.events[0]?.actionIndex ?? before);
        },
    });

    const canLoadEarlier =
        oldest !== undefined &&
        oldest > FIRST_EVENT_SEQ &&
        exhaustedAt !== oldest;

    const { mutate, isPending: isLoading } = mutation;

    const loadEarlier = useCallback(() => {
        if (oldest !== undefined) mutate(oldest);
    }, [oldest, mutate]);

    return useMemo(
        () => ({ canLoadEarlier, isLoading, loadEarlier }),
        [canLoadEarlier, isLoading, loadEarlier]
    );
}
