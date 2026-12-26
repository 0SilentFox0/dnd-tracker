'use client';

import { useTranslations } from 'next-intl';

import {
    enterMarker,
    exitMap,
    restHeroes,
    travelHeroes,
} from '@/lib/api/world';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { useCrudMutation } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world/keys';
import type { RestRequest, TravelRest } from '@/types/campaign/world';

export function useWorldTravel(campaignId: string) {
    const t = useTranslations('world.travel.errors');

    const worldKeysFor = () => [
        worldKeys.viewAll(campaignId),
        worldKeys.mapAll(campaignId),
        worldKeys.log(campaignId),
        worldKeys.trailAll(campaignId),
    ];

    const characterKeysFor = () => [
        characterKeys.sheet(campaignId),
        characterKeys.lists(campaignId),
        characterKeys.logs(campaignId),
    ];

    const invalidateKeys = (
        _data: unknown,
        { rest, minutes }: { rest: TravelRest; minutes?: number }
    ) => [
        ...worldKeysFor(),
        ...(rest === 'none' ? [] : characterKeysFor()),
        ...(minutes ? [campaignKeys.clock(campaignId)] : []),
    ];

    const travel = useCrudMutation({
        mutationFn: (data: Parameters<typeof travelHeroes>[1]) =>
            travelHeroes(campaignId, data),
        invalidateKeys,
        errorText: t('travel'),
    });

    const enter = useCrudMutation({
        mutationFn: (data: Parameters<typeof enterMarker>[1]) =>
            enterMarker(campaignId, data),
        invalidateKeys,
        errorText: t('enter'),
    });

    const exit = useCrudMutation({
        mutationFn: (data: Parameters<typeof exitMap>[1]) =>
            exitMap(campaignId, data),
        invalidateKeys,
        errorText: t('exit'),
    });

    const rest = useCrudMutation({
        mutationFn: (data: RestRequest) => restHeroes(campaignId, data),
        invalidateKeys: () => [...worldKeysFor(), ...characterKeysFor()],
        errorText: t('rest'),
    });

    return {
        travel,
        enter,
        exit,
        rest,
        isPending:
            travel.isPending ||
            enter.isPending ||
            exit.isPending ||
            rest.isPending,
    };
}
