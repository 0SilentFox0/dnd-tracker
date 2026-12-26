'use client';

import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { scenarioKeys } from './keys';

import { reorderScenarioPages } from '@/lib/api/scenario';
import { useCrudMutation } from '@/lib/hooks/common';
import type { ScenarioPageSummary } from '@/types/campaign/scenario';

// the server also pulls equal places apart; its answer replaces this
function withOrder(pages: ScenarioPageSummary[], ids: string[]) {
    const places = pages
        .filter((p) => ids.includes(p.id))
        .map((p) => p.sortOrder)
        .sort((a, b) => a - b);

    return pages.map((p) =>
        ids.includes(p.id)
            ? { ...p, sortOrder: places[ids.indexOf(p.id)] }
            : p
    );
}

/** Moves a page inside its group: shown at once, written in the order of the clicks. */
export function usePageOrder(
    campaignId: string,
    {
        onMoved,
        onError,
    }: {
        onMoved(page: ScenarioPageSummary): void;
        onError(error: unknown): void;
    }
) {
    const queryClient = useQueryClient();

    const listKey = scenarioKeys.list(campaignId);

    const moves = useRef(0);

    const reorder = useCrudMutation({
        mutationFn: (ids: string[]) => reorderScenarioPages(campaignId, ids),
        // each request carries the whole order, so the last one must be written last
        scope: { id: `scenario-order:${campaignId}` },
        // a list read between two moves would show the order without the second
        invalidateKeys: () => (moves.current > 1 ? [] : [listKey]),
        onSettled: () => {
            moves.current -= 1;
        },
        onMutate: async (ids) => {
            moves.current += 1;

            await queryClient.cancelQueries({ queryKey: listKey });

            const before =
                queryClient.getQueryData<ScenarioPageSummary[]>(listKey);

            queryClient.setQueryData<ScenarioPageSummary[]>(
                listKey,
                (old) => old && withOrder(old, ids)
            );

            return { before };
        },
        onSuccess: (moved) => moved.forEach(onMoved),
        onError: (error, _ids, context) => {
            queryClient.setQueryData(listKey, context?.before);
            void queryClient.invalidateQueries({ queryKey: listKey });
            onError(error);
        },
    });

    const move = useCallback(
        async (id: string, dir: -1 | 1, siblings: ScenarioPageSummary[]) => {
            const at = siblings.findIndex((p) => p.id === id);

            const to = at + dir;

            if (at < 0 || !siblings[to]) return;

            const ids = siblings.map((p) => p.id);

            [ids[at], ids[to]] = [ids[to], ids[at]];

            await reorder.mutateAsync(ids);
        },
        [reorder]
    );

    return { move, isPending: reorder.isPending };
}
