'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';
import {
    getRulesVersion,
    getRulesVersions,
    restoreRulesVersion,
} from '@/lib/api/rules-history';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    invalidateCampaignExceptRules,
    invalidateCampaignRules,
} from '@/lib/hooks/campaigns/invalidate';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { useNotify } from '@/lib/hooks/common';
import { preloadSystem } from '@/lib/utils/rules/systems/composition/preload';
import type {
    RulesVersionPreview,
    RulesVersionSummary,
} from '@/types/rules-history';

const isReserveStaleError = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.errorKey === API_ERRORS.MAGIC_CONVERSION_STALE;

const isStaleError = (error: unknown): boolean =>
    isReserveStaleError(error) ||
    (error instanceof ApiError && error.errorKey === API_ERRORS.RULES_CHANGED);

export interface RulesHistory {
    list: {
        versions: RulesVersionSummary[];
        isLoading: boolean;
        error: unknown;
        reload: () => void;
    };
    preview: {
        data?: RulesVersionPreview;
        isLoading: boolean;
        error: unknown;
        reload: () => void;
    };
    restore: {
        run: () => Promise<boolean>;
        isPending: boolean;
        isStale: boolean;
        /** Stale because the heroes' reserves moved, not the rules */
        isReserveStale: boolean;
    };
}

export function useRulesHistory(
    campaignId: string,
    { open, selected }: { open: boolean; selected: number | null }
): RulesHistory {
    const queryClient = useQueryClient();

    const router = useRouter();

    const notify = useNotify();

    const t = useTranslations('rules');

    const list = useQuery({
        queryKey: campaignKeys.rulesHistory(campaignId),
        queryFn: () => getRulesVersions(campaignId),
        enabled: open,
        staleTime: 0,
    });

    const preview = useQuery({
        queryKey: campaignKeys.rulesVersion(campaignId, selected ?? 0),
        queryFn: () => getRulesVersion(campaignId, selected!),
        enabled: open && selected !== null,
        staleTime: 0,
    });

    const mutation = useMutation({
        mutationFn: ({
            number,
            ...body
        }: {
            number: number;
            expected: string;
            conversion?: string;
        }) => restoreRulesVersion(campaignId, number, body),
        onSuccess: async (view) => {
            await preloadSystem(view.system);

            queryClient.setQueryData(campaignKeys.rules(campaignId), view);
            await invalidateCampaignExceptRules(queryClient, campaignId);
            router.refresh();
        },
        onError: async (error) => {
            if (!isStaleError(error)) return;

            await Promise.all([
                list.refetch(),
                preview.refetch(),
                invalidateCampaignRules(queryClient, campaignId),
            ]);
        },
    });

    const { reset } = mutation;

    useEffect(() => {
        if (!open) reset();
    }, [open, reset]);

    const run = async () => {
        const data = preview.data;

        if (!data) return false;

        try {
            await mutation.mutateAsync({
                number: data.number,
                expected: data.expected,
                ...(data.conversion && {
                    conversion: data.conversion.expected,
                }),
            });

            return true;
        } catch (error) {
            if (!isStaleError(error))
                await notify(
                    error instanceof Error
                        ? error.message
                        : t('form.saveFailed')
                );

            return false;
        }
    };

    return {
        list: {
            versions: list.data ?? [],
            isLoading: list.isLoading,
            error: list.error,
            reload: () => void list.refetch(),
        },
        preview: {
            data: preview.data,
            isLoading: preview.isFetching,
            error: preview.error,
            reload: () => void preview.refetch(),
        },
        restore: {
            run,
            isPending: mutation.isPending,
            isStale:
                isStaleError(mutation.error) &&
                mutation.variables?.number === selected,
            isReserveStale: isReserveStaleError(mutation.error),
        },
    };
}
