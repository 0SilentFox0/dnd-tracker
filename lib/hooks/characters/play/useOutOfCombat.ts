'use client';

import { useTranslations } from 'next-intl';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import {
    castUtilitySpell,
    getCharacterLog,
    patchResources,
    postExperience,
    postRest,
    postSheetRoll,
    removeSheetEffect,
} from '@/lib/api/characters';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { useCrudMutation, useNotify } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { ENTITY_STALE_MS } from '@/lib/providers/query-provider';
import type { UtilityCastInput } from '@/lib/schemas/characters/out-of-combat';
import { errorMessage } from '@/lib/utils/common/error-message';
import type {
    AwardXpBody,
    ResourcesEditBody,
    RestBody,
} from '@/types/characters/operations';
import type { CharacterSheet } from '@/types/characters/sheet';
import type { SheetRollBody } from '@/types/characters/sheet-rolls';

const partyKeys = (c: string) => [
    characterKeys.sheet(c),
    characterKeys.lists(c),
    characterKeys.logs(c),
    characterKeys.stashes(c),
];

const heroKeys = (c: string, id: string) => [
    characterKeys.sheet(c, id),
    characterKeys.lists(c),
    characterKeys.log(c, id),
    characterKeys.stash(c, id),
];

export function useRest(campaignId: string) {
    const t = useTranslations('rest.errors');

    const queryClient = useQueryClient();

    return useCrudMutation({
        mutationFn: (body: RestBody) => postRest(campaignId, body),
        invalidateKeys: partyKeys(campaignId),
        errorText: t('restFailed'),
        onSuccess: ({ gameMinutes }) =>
            queryClient.setQueryData(campaignKeys.clock(campaignId), {
                gameMinutes,
            }),
    });
}

export function useAwardXp(campaignId: string) {
    const t = useTranslations('rest.errors');

    return useCrudMutation({
        mutationFn: (body: AwardXpBody) => postExperience(campaignId, body),
        invalidateKeys: partyKeys(campaignId),
        errorText: t('xpFailed'),
    });
}

export function useSheetRoll(campaignId: string, characterId: string) {
    return useCrudMutation({
        mutationFn: (body: SheetRollBody) =>
            postSheetRoll(campaignId, characterId, body),
        invalidateKeys: (_r, body) =>
            ('useInspiration' in body && body.useInspiration) ||
            ('extra' in body && body.extra)
                ? heroKeys(campaignId, characterId)
                : [characterKeys.log(campaignId, characterId)],
    });
}

export function useUtilityCast(campaignId: string, characterId: string) {
    const t = useTranslations('characterProfile.spellBook');

    const tr = useTranslator();

    const notify = useNotify();

    const mutation = useCrudMutation({
        mutationFn: (body: UtilityCastInput) =>
            castUtilitySpell(campaignId, characterId, body),
        invalidateKeys: heroKeys(campaignId, characterId),
    });

    const cast = async (body: UtilityCastInput) => {
        try {
            const { log } = await mutation.mutateAsync(body);

            const test = log.test
                ? ` ${t(
                      log.test.success ? 'castTestPassed' : 'castTestFailed'
                  )}`
                : '';

            const done = log.travel
                ? t('castTravelDone', {
                      name: log.name,
                      marker: log.travel.markerName,
                  })
                : t('castDone', { name: log.name });

            await notify(`${done}${test}`);
        } catch (error) {
            await notify(
                translateIssue(tr, {
                    message: errorMessage(error, t('castFailed')),
                })
            );
        }
    };

    return { cast, isPending: mutation.isPending };
}

export function useRemoveSheetEffect(campaignId: string, characterId: string) {
    const t = useTranslations('characterProfile.sheetEffects');

    return useCrudMutation({
        mutationFn: (entryId: string) =>
            removeSheetEffect(campaignId, characterId, entryId),
        invalidateKeys: heroKeys(campaignId, characterId),
        errorText: t('removeFailed'),
    });
}

export function useEditResources(
    campaignId: string,
    characterId: string,
    errorText?: string
) {
    const t = useTranslations('rest.errors');

    return useCrudMutation({
        mutationFn: (body: ResourcesEditBody) =>
            patchResources(campaignId, characterId, body),
        invalidateKeys: heroKeys(campaignId, characterId),
        errorText: errorText ?? t('resourcesFailed'),
    });
}

export function useSlotToggle(campaignId: string, characterId: string) {
    const t = useTranslations('characterProfile.slots');

    const queryClient = useQueryClient();

    const keys = [
        characterKeys.sheet(campaignId, characterId),
        characterKeys.sheetSummary(campaignId, characterId),
    ];

    const mutation = useCrudMutation({
        mutationFn: (body: ResourcesEditBody) =>
            patchResources(campaignId, characterId, body),
        invalidateKeys: heroKeys(campaignId, characterId),
        errorText: t('failed'),
        onMutate: async ({ slotsSpent }) => {
            await Promise.all(
                keys.map((queryKey) => queryClient.cancelQueries({ queryKey }))
            );

            const previous = keys.map((key) =>
                queryClient.getQueryData<CharacterSheet>(key)
            );

            keys.forEach((key) =>
                queryClient.setQueryData<CharacterSheet>(key, (old) =>
                    old ? withSlotsSpent(old, slotsSpent ?? {}) : old
                )
            );

            return { previous };
        },
        onError: (_e, _v, context) =>
            keys.forEach((key, i) =>
                queryClient.setQueryData(key, context?.previous[i])
            ),
    });

    return {
        setCurrent: (slot: string, max: number, current: number) =>
            mutation.mutateOk({ slotsSpent: { [slot]: max - current } }),
        isPending: mutation.isPending,
    };
}

const isPool = (v: unknown): v is { max: number; current: number } =>
    typeof v === 'object' && !!v && 'max' in v && 'current' in v;

function withSlotsSpent(
    sheet: CharacterSheet,
    spent: Record<string, number>
): CharacterSheet {
    const current = (max: number, key: string, now: number) =>
        key in spent ? Math.max(0, max - spent[key]) : now;

    // a named pool is a sheet field of the same name as its slot key
    const named = Object.entries(sheet).flatMap(([key, pool]) =>
        key in spent && isPool(pool)
            ? [[key, { ...pool, current: current(pool.max, key, pool.current) }]]
            : []
    );

    return {
        ...sheet,
        ...(sheet.slots && {
            slots: sheet.slots.map((s) => ({
                ...s,
                current: current(s.count, String(s.level), s.current),
            })),
        }),
        ...Object.fromEntries(named),
    };
}

export function useCharacterLog(
    campaignId: string,
    characterId: string,
    enabled = true
) {
    return useInfiniteQuery({
        queryKey: characterKeys.log(campaignId, characterId),
        queryFn: ({ pageParam }) =>
            getCharacterLog(campaignId, characterId, pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
        enabled,
        staleTime: ENTITY_STALE_MS,
    });
}
