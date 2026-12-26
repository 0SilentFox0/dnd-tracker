'use client';

import { useRef } from 'react';

import { type HeroSelection, useHeroSelection } from './useHeroSelection';
import type { RosterHero } from './useWorldHeroes';
import { useWorldTravel } from './useWorldTravel';

import { MAX_CLOCK_STEP } from '@/lib/constants/campaign/game-clock';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useKeptState } from '@/lib/hooks/world/interface/useKeptState';
import { useWorldMaps } from '@/lib/hooks/world/useWorldMaps';
import type { MapPoint, TravelRest, WorldMarker } from '@/types/campaign/world';

export interface TravelMoved {
    kind: 'travel' | 'enter' | 'exit';
    fromMapId: string;
    destMapId: string;
}

interface Options {
    campaignId: string;
    mapId: string;
    heroes: RosterHero[];
    onMapIds: string[];
    target: MapPoint | null;
    selectedMarker: WorldMarker | null;
    onMoved?(e: TravelMoved): void;
    selection?: HeroSelection;
}

export function useTravelPanel({
    campaignId,
    mapId,
    heroes,
    onMapIds,
    target,
    selectedMarker,
    onMoved,
    selection,
}: Options) {
    const ownSelection = useHeroSelection(heroes);

    const { selected, toggle, allSelected, selectAll } =
        selection ?? ownSelection;

    const [rest, setRest] = useKeptState<TravelRest>('travel:rest', 'none');

    const [hours, setHours] = useKeptState('travel:hours', '');

    const minutes = Math.min(
        MAX_CLOCK_STEP,
        Math.round(Math.max(0, Number(hours) || 0) * 60)
    );

    const {
        travel,
        enter,
        exit,
        rest: restMutation,
        isPending,
    } = useWorldTravel(campaignId);

    const { data: rules } = useCampaignRules(campaignId);

    const maps = useWorldMaps(campaignId);

    const busy = useRef(false);

    // a second click can land before the first render disables the button
    const run = (action: () => Promise<unknown>) => {
        if (busy.current) return;

        busy.current = true;
        void action().finally(() => (busy.current = false));
    };

    // mutation errors are already notified by useCrudMutation
    const moved = async (
        kind: TravelMoved['kind'],
        request: Promise<{ positions: { mapId: string }[] }>
    ) => {
        const result = await request.catch(() => null);

        if (result)
            onMoved?.({
                kind,
                fromMapId: mapId,
                destMapId: result.positions[0]?.mapId ?? mapId,
            });
    };

    const ready = selected.length > 0 && !isPending;

    const nested = !!maps.data?.find((m) => m.id === mapId)?.parentMarkerId;

    const canExit =
        ready && nested && selected.every((id) => onMapIds.includes(id));

    const restEnabled = !!rules?.outOfCombat.persistResources;

    const canRest =
        ready &&
        restEnabled &&
        rest !== 'none' &&
        selected.every((id) => onMapIds.includes(id));

    const childMapId = selectedMarker?.childMapId ?? null;

    return {
        selected,
        toggle,
        allSelected,
        selectAll,
        rest,
        setRest,
        hours,
        setHours,
        isPending,
        canMove: ready && !!target,
        canEnter: !!childMapId,
        nested,
        canExit,
        canAct: ready,
        restEnabled,
        restOff: !!rules && !restEnabled,
        canRest,
        restNow: () => {
            if (canRest)
                run(() =>
                    restMutation.mutateOk({
                        mapId,
                        characterIds: selected,
                        kind: rest,
                    })
                );
        },
        move: () => {
            if (ready && target)
                run(() =>
                    moved(
                        'travel',
                        travel.mutateAsync({
                            mapId,
                            characterIds: selected,
                            to: target,
                            toMarkerId: selectedMarker?.id,
                            rest,
                            minutes: minutes || undefined,
                        })
                    )
                );
        },
        enterMarker: () => {
            if (ready && selectedMarker && childMapId)
                run(() =>
                    moved(
                        'enter',
                        enter.mutateAsync({
                            markerId: selectedMarker.id,
                            characterIds: selected,
                            rest,
                            minutes: minutes || undefined,
                        })
                    )
                );
        },
        exitMap: () => {
            if (canExit)
                run(() =>
                    moved(
                        'exit',
                        exit.mutateAsync({
                            mapId,
                            characterIds: selected,
                            rest,
                            minutes: minutes || undefined,
                        })
                    )
                );
        },
    };
}
