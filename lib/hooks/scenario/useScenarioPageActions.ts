'use client';

import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { scenarioKeys } from './keys';
import { usePageOrder } from './usePageOrder';

import {
    createScenarioPage,
    deleteScenarioPage,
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

    const order = usePageOrder(campaignId, {
        onMoved: mergeIntoPageCache,
        onError: onError(t('saveFailed')),
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deleteScenarioPage(campaignId, id),
        invalidateKeys,
        onError: onError(t('deleteFailed')),
    });

    return {
        create: create.mutateAsync,
        updateMeta: (id: string, data: UpdateScenarioMetaData) =>
            update.mutateAsync({ id, data }),
        remove: async (id: string) => void (await remove.mutateAsync(id)),
        move: order.move,
        isPending:
            create.isPending ||
            update.isPending ||
            order.isPending ||
            remove.isPending,
    };
}
