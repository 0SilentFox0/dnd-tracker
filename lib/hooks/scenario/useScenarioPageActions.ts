'use client';

import { useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { scenarioKeys } from './keys';

import {
    createScenarioPage,
    deleteScenarioPage,
    reorderScenarioPages,
    updateScenarioMeta,
} from '@/lib/api/scenario';
import { useCrudMutation, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import type {
    CreateScenarioPageData,
    ScenarioPage,
    ScenarioPageSummary,
    UpdateScenarioMetaData,
} from '@/types/scenario';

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

export function useScenarioPageActions(campaignId: string) {
    const queryClient = useQueryClient();

    const notify = useNotify();

    const t = useTranslations('scenario.actions');

    const onError = (fallback: string) => (error: unknown) =>
        void notify(errorMessage(error, fallback));

    const listKey = scenarioKeys.list(campaignId);

    const invalidateKeys = [listKey];

    const mergeIntoPageCache = (summary: ScenarioPageSummary) =>
        queryClient.setQueryData<ScenarioPage>(
            scenarioKeys.page(campaignId, summary.id),
            (old) => {
                if (!old) return old;

                // mirrors the server rule: a scene marked played has all its sections played
                const completes =
                    old.kind === 'scene' &&
                    summary.status === 'played' &&
                    old.status !== 'played';

                return {
                    ...old,
                    ...summary,
                    content: completes
                        ? {
                              ...old.content,
                              sections: old.content.sections.map((s) => ({
                                  ...s,
                                  played: true,
                              })),
                          }
                        : old.content,
                    version: completes ? summary.version : old.version,
                };
            }
        );

    const create = useCrudMutation({
        mutationFn: (data: CreateScenarioPageData) =>
            createScenarioPage(campaignId, data),
        invalidateKeys,
        onError: onError(t('createFailed')),
    });

    const update = useCrudMutation({
        mutationFn: ({
            id,
            data,
        }: {
            id: string;
            data: UpdateScenarioMetaData;
        }) => updateScenarioMeta(campaignId, id, data),
        invalidateKeys,
        onSuccess: mergeIntoPageCache,
        onError: onError(t('saveFailed')),
    });

    const moves = useRef(0);

    const reorder = useCrudMutation({
        mutationFn: (ids: string[]) => reorderScenarioPages(campaignId, ids),
        // each request carries the whole order, so the last one must be written last
        scope: { id: `scenario-order:${campaignId}` },
        // a list read between two moves would show the order without the second
        invalidateKeys: () => (moves.current > 1 ? [] : invalidateKeys),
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
        onSuccess: (moved) => moved.forEach(mergeIntoPageCache),
        onError: (error, _ids, context) => {
            queryClient.setQueryData(listKey, context?.before);
            void queryClient.invalidateQueries({ queryKey: listKey });
            onError(t('saveFailed'))(error);
        },
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deleteScenarioPage(campaignId, id),
        invalidateKeys,
        onError: onError(t('deleteFailed')),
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

    return {
        create: create.mutateAsync,
        updateMeta: (id: string, data: UpdateScenarioMetaData) =>
            update.mutateAsync({ id, data }),
        remove: async (id: string) => void (await remove.mutateAsync(id)),
        move,
        isPending:
            create.isPending ||
            update.isPending ||
            reorder.isPending ||
            remove.isPending,
    };
}
