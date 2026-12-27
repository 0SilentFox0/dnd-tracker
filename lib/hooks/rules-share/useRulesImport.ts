'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { rulesShareKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import {
    addRulesPack,
    getRulesPack,
    listOwnCampaigns,
    previewRulesPack,
} from '@/lib/api/rules-share';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignRole, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { useSessionUser } from '@/lib/hooks/auth/useSessionUser';
import { invalidateCampaignRules } from '@/lib/hooks/campaigns/invalidate';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { useDebouncedValue, useNotify } from '@/lib/hooks/common';
import { PACK_LIMITS } from '@/lib/utils/rules/share/limits';
import type { EntryChoice, PlanEntry } from '@/lib/utils/rules/share/plan';

type Source = { revision: number } & (
    | { pack: unknown }
    | { campaignId: string }
);

interface Choices {
    revision: number;
    map: Record<string, EntryChoice>;
}

const NO_CHOICES: Choices = { revision: 0, map: {} };

/** The chosen file or campaign, and the pack it gives */
function useImportSource() {
    const t = useTranslations('rulesShare.errors');

    const [source, setSource] = useState<Source | null>(null);

    const [fileError, setFileError] = useState<string | null>(null);

    const revision = useRef(0);

    const from = source && 'campaignId' in source ? source.campaignId : '';

    const other = useQuery({
        queryKey: rulesShareKeys.source(from, source?.revision ?? 0),
        queryFn: () => getRulesPack(from),
        enabled: !!from,
        staleTime: Infinity,
        gcTime: 0,
        retry: false,
    });

    const reset = () => {
        revision.current += 1;
        setSource(null);
        setFileError(null);
    };

    const readFile = async (file: File) => {
        reset();

        const own = revision.current;

        const tooBig = file.size > PACK_LIMITS.bytes;

        if (tooBig)
            return setFileError(
                t('tooBig', { max: PACK_LIMITS.bytes / 1024 })
            );

        try {
            const pack: unknown = JSON.parse(await file.text());

            if (own === revision.current) setSource({ revision: own, pack });
        } catch {
            if (own === revision.current) setFileError(t('notJson'));
        }
    };

    return {
        revision: source?.revision ?? 0,
        picked: !!source,
        pack: source && 'pack' in source ? source.pack : other.data?.pack,
        isLoading: other.isLoading,
        error: fileError ?? other.error?.message ?? null,
        skipped: from ? (other.data?.skipped ?? []) : [],
        file: (file: File) => void readFile(file),
        campaign: (campaignId: string) => {
            reset();
            setSource({ revision: revision.current, campaignId });
        },
        reset,
    };
}

/** The plan of the pack under the current choices; a choice asks again after a pause */
function useImportPlan(campaignId: string, revision: number, pack: unknown) {
    const [choices, setChoices] = useState<Choices>(NO_CHOICES);

    const settled = useDebouncedValue(choices, 300);

    const map = settled.revision === revision ? settled.map : NO_CHOICES.map;

    const query = useQuery({
        queryKey: rulesShareKeys.plan(campaignId, revision, map),
        queryFn: () => previewRulesPack(campaignId, { pack, choices: map }),
        enabled: pack !== undefined,
        placeholderData: (previous, last) =>
            last?.queryKey[2] === revision ? previous : undefined,
        staleTime: 0,
        gcTime: 0,
        retry: false,
    });

    const [kept, setKept] = useState<{
        revision: number;
        data: NonNullable<typeof query.data>;
    }>();

    const fresh = query.isPlaceholderData ? undefined : query.data;

    if (fresh && fresh !== kept?.data) setKept({ revision, data: fresh });

    // an error leaves the last plan of this pack on screen
    const data =
        query.data ?? (kept?.revision === revision ? kept.data : undefined);

    const pending = choices.revision === revision ? choices.map : {};

    const entries: PlanEntry[] = (data?.plan.entries ?? []).map((e) => {
        const wanted = pending[e.key];

        return wanted && e.allowed.includes(wanted)
            ? { ...e, choice: wanted }
            : e;
    });

    return {
        query,
        data,
        entries,
        isSettled:
            !query.error &&
            (choices.revision !== revision || settled === choices) &&
            !query.isFetching &&
            !query.isPlaceholderData,
        choose: (key: string, choice: EntryChoice) =>
            setChoices({ revision, map: { ...pending, [key]: choice } }),
    };
}

export function useRulesImport(campaignId: string) {
    const queryClient = useQueryClient();

    const notify = useNotify();

    const t = useTranslations('rulesShare.import');

    const source = useImportSource();

    const plan = useImportPlan(campaignId, source.revision, source.pack);

    const [changedAt, setChangedAt] = useState<number | null>(null);

    const add = useMutation({
        mutationFn: (basis: string) =>
            addRulesPack(campaignId, {
                pack: source.pack,
                choices: Object.fromEntries(
                    plan.entries.map((e) => [e.key, e.choice])
                ),
                basis,
            }),
    });

    const isStale = (error: unknown) =>
        error instanceof ApiError && error.errorKey === API_ERRORS.RULES_CHANGED;

    const run = async (): Promise<boolean> => {
        const basis = plan.data?.basis;

        if (!basis) return false;

        setChangedAt(null);

        try {
            const { added } = await add.mutateAsync(basis);

            await Promise.all([
                invalidateCampaignRules(queryClient, campaignId),
                queryClient.invalidateQueries({
                    queryKey: campaignKeys.rulesHistory(campaignId),
                }),
            ]);

            void notify(t('done', added));

            return true;
        } catch (error) {
            if (isStale(error)) {
                setChangedAt(source.revision);
                await plan.query.refetch();
            }

            return false;
        }
    };

    const { data } = plan;

    const added = plan.entries.some(
        (e) => e.choice === 'take' || e.choice === 'separate'
    );

    return {
        source: {
            file: source.file,
            campaign: source.campaign,
            reset: source.reset,
            error: source.error ?? plan.query.error?.message ?? null,
            skipped: source.skipped,
        },
        plan:
            source.picked && !source.error && (data || !plan.query.error)
                ? {
                      entries: plan.entries,
                      texts: data?.texts ?? {},
                      room: data?.plan.room,
                      foreignSystem: data?.plan.foreignSystem ?? false,
                      choose: plan.choose,
                      isLoading: !data,
                  }
                : null,
        apply: {
            run,
            canRun: !!data && plan.isSettled && added && !add.isPending,
            isPending: add.isPending,
            isStale: changedAt !== null && changedAt === source.revision,
            error:
                add.error && !isStale(add.error) ? add.error.message : null,
        },
    };
}

export type RulesImport = ReturnType<typeof useRulesImport>;

/** The other campaigns the user runs as DM */
export function useOwnDmCampaigns(campaignId: string) {
    const userId = useSessionUser()?.id;

    const query = useQuery({
        queryKey: rulesShareKeys.campaigns(),
        queryFn: listOwnCampaigns,
    });

    return {
        campaigns: (query.data ?? []).filter(
            (c) =>
                c.id !== campaignId &&
                !isDemoCopy(c) &&
                c.members?.some(
                    (m) => m.userId === userId && m.role === CampaignRole.DM
                )
        ),
        isLoading: query.isLoading || !userId,
        error: query.error?.message ?? null,
    };
}
