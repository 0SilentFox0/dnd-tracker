import { type Dispatch, type SetStateAction, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { avatarStep, type RollKey } from './draft-form-helpers';

import {
    characterKeys,
    draftPortraitsQuery,
    type RollStep,
    useDraftPortraits,
} from '@/lib/hooks/systems-kit';
import { createRng, pick } from '@/lib/utils/systems-kit/hero-generate';
import type { DraftInput } from '@/types/characters';

interface Options {
    campaignId: string;
    values: DraftInput;
    setValues: Dispatch<SetStateAction<DraftInput>>;
    start(steps: Array<RollStep<RollKey>>): void;
}

export function useDraftPortraitRoll({
    campaignId,
    values: { race, avatar },
    setValues,
    start,
}: Options) {
    const queryClient = useQueryClient();

    const pools = useDraftPortraits(campaignId);

    const poolOf = useCallback(
        (name: string) =>
            queryClient.getQueryData<Record<string, string[]>>(
                characterKeys.draftPortraits(campaignId)
            )?.[name] ?? [],
        [queryClient, campaignId]
    );

    /** A portrait for a rolled hero; when the pool is not loaded yet it arrives later, unless the race has changed */
    const forHero = useCallback(
        (heroRace: string, seed: number) => {
            const pool = poolOf(heroRace);

            if (pool.length) return { url: pick(createRng(seed), pool), pool };

            if (heroRace)
                queryClient
                    .fetchQuery(draftPortraitsQuery(campaignId))
                    .then((loadedPools) => {
                        const loaded = loadedPools[heroRace] ?? [];

                        if (loaded.length)
                            setValues((prev) =>
                                prev.race === heroRace && prev.avatar === avatar
                                    ? {
                                          ...prev,
                                          avatar: pick(createRng(seed), loaded),
                                      }
                                    : prev
                            );
                    })
                    .catch(() => undefined);
        },
        [poolOf, queryClient, campaignId, setValues, avatar]
    );

    const reroll = useCallback(() => {
        const pool = poolOf(race);

        const options =
            pool.length > 1 ? pool.filter((url) => url !== avatar) : pool;

        if (!options.length) return;

        const next = pick(createRng(Date.now()), options);

        setValues((prev) => ({ ...prev, avatar: next }));
        start([avatarStep(next, pool)]);
    }, [setValues, poolOf, start, race, avatar]);

    return {
        forHero,
        reroll,
        canReroll: (pools.data?.[race]?.length ?? 0) > 0,
        isPending: pools.isPending,
    };
}
