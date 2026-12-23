import { useCallback, useMemo } from 'react';

import { useRaceProfiles } from './useRaceProfiles';

import { useFeats } from '@/lib/hooks/feats';
import { useRaces } from '@/lib/hooks/races';
import { useCareers } from '@/systems/wfrp/hooks/careers';
import type { CanonCtx } from '@/systems/wfrp/rules/creation';

export function useWfrpDraftCatalog({
    campaignId,
    canonMode,
    advanceStep,
}: {
    campaignId: string;
    canonMode: boolean;
    advanceStep: number;
}) {
    const races = useRaces(campaignId);

    const profiles = useRaceProfiles(campaignId);

    const careers = useCareers(campaignId);

    const feats = useFeats(campaignId);

    const careerName = useCallback(
        (id: string) => careers.data?.find((c) => c.id === id)?.name ?? id,
        [careers.data]
    );

    const featName = useCallback(
        (id: string) => feats.data?.find((f) => f.id === id)?.name ?? id,
        [feats.data]
    );

    const featMaxRank = useCallback(
        (id: string) => feats.data?.find((f) => f.id === id)?.maxRank ?? 1,
        [feats.data]
    );

    const careerIds = useMemo(
        () => (careers.data ?? []).map((c) => c.id),
        [careers.data]
    );

    const featIds = useMemo(
        () => (feats.data ?? []).map((f) => f.id),
        [feats.data]
    );

    const canonCtx = useMemo<CanonCtx | undefined>(
        () =>
            canonMode
                ? {
                      step: advanceStep,
                      tier1: Object.fromEntries(
                          (careers.data ?? []).flatMap((c) =>
                              c.tiers[0] ? [[c.id, c.tiers[0]]] : []
                          )
                      ),
                  }
                : undefined,
        [canonMode, advanceStep, careers.data]
    );

    return {
        races,
        profiles,
        careers,
        feats,
        careerName,
        featName,
        featMaxRank,
        careerIds,
        featIds,
        canonCtx,
    };
}
