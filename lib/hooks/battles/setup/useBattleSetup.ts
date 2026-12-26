'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useBattle } from '../useBattles';
import { useBattleForm } from './useBattleForm';
import { useBattleLibraryMap } from './useBattleLibraryMap';
import { useBattleParticipants } from './useBattleParticipants';
import { useBattlePlacementMap } from './useBattlePlacementMap';
import { useNewBattleData } from './useNewBattleData';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { CharacterType } from '@/lib/constants/characters';
import { useBalanceSuggestions } from '@/lib/hooks/battles/setup/balance/useBalanceSuggestions';
import { useFairBalance } from '@/lib/hooks/battles/setup/balance/useFairBalance';
import { useXpBalance } from '@/lib/hooks/battles/setup/balance/useXpBalance';
import { useBattleMapEditor } from '@/lib/hooks/battles/setup/map/useBattleMapEditor';
import { useBattlePlacement } from '@/lib/hooks/battles/setup/placement/useBattlePlacement';
import {
    useCampaignRules,
    useCampaignSystemSelection,
} from '@/lib/hooks/campaigns';
import { hitModelOf } from '@/lib/utils/battle/balance/hit-model';
import { sharedEnemyRace } from '@/lib/utils/battle/balance/setup';
import { encounterBudgetOf } from '@/lib/utils/battle/balance/xp-budget';
import type { StartSlot } from '@/lib/utils/battle/placement';
import { clamp } from '@/lib/utils/common/clamp';
import { fromJson } from '@/lib/utils/common/records/json';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { FALLBACK_SYSTEM_KEY } from '@/lib/utils/rules/systems/catalog';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { BattleMapConfig, BattleMapRef } from '@/types/battle/grid';

export interface BattleSetupInitial {
    name: string;
    description: string;
    participants: BattlePreparationParticipant[];
    map?: BattleMapConfig | null;
    mapRef?: BattleMapRef | null;
    status?: string;
    turnTimerSeconds?: number | null;
}

function systemFacts(
    rules: Ruleset | undefined,
    seeded: ReturnType<typeof useCampaignSystemSelection>
) {
    const known = rules ?? {
        system: seeded
            ? { ...seeded, modules: seeded.modules && [...seeded.modules] }
            : { key: FALLBACK_SYSTEM_KEY },
    };

    return {
        hitModel: hitModelOf(known),
        hpWord: ruleSystemOf(known).progression.hpLabel.chip,
    };
}

export function useBattleSetup(
    campaignId: string,
    battleId?: string,
    initial?: BattleSetupInitial,
    placementActive = true
) {
    const [formData, setFormData] = useState({
        name: initial?.name ?? '',
        description: initial?.description ?? '',
        turnTimerSeconds: initial?.turnTimerSeconds ?? null,
    });

    const { characters, units, entityStats, loadingData, races } =
        useNewBattleData(campaignId);

    const { data: rules } = useCampaignRules(campaignId);

    const budget = rules && encounterBudgetOf(rules);

    const seededSystem = useCampaignSystemSelection(campaignId);

    const { hitModel, hpWord } = systemFacts(rules, seededSystem);

    const balanceKind: 'fair' | 'xp' = budget ? 'xp' : 'fair';

    const participants = useBattleParticipants(initial?.participants);

    const mapEditor = useBattleMapEditor(initial?.map);

    const sizeOf = useCallback(
        (slot: StartSlot) =>
            slot.type === ParticipantSourceType.UNIT
                ? clamp(units.find((u) => u.id === slot.id)?.gridSize ?? 1, 1, 4)
                : 1,
        [units]
    );

    const libraryMap = useBattleLibraryMap(campaignId, {
        linked: initial?.mapRef,
        isEdit: !!battleId,
        status: initial?.status,
        hadMap: !!initial?.map,
    });

    const { setStartZones } = mapEditor.actions;

    const pickedMap = useRef(libraryMap.selectedId);

    useEffect(() => {
        if (pickedMap.current === libraryMap.selectedId) return;

        pickedMap.current = libraryMap.selectedId;

        if (libraryMap.selectedId === null && libraryMap.isChanged) return;

        setStartZones(undefined);
    }, [libraryMap.selectedId, libraryMap.isChanged, setStartZones]);

    const formZones = mapEditor.state.map.startZones;

    const {
        map: placementMap,
        tiles: placementTiles,
        ready: placementReady,
    } = useBattlePlacementMap({
        campaignId,
        library: libraryMap,
        own: mapEditor.state.value,
        initialMap: initial?.map,
        linkedVersion: initial?.mapRef?.version,
        zones: formZones,
        enabled: placementActive,
    });

    const placement = useBattlePlacement({
        participants,
        map: placementMap,
        sizeOf,
    });

    const form = useBattleForm({
        campaignId,
        battleId,
        formData,
        participants: participants.list,
        map: mapEditor.state.value,
        startZones: formZones,
        library: {
            mapId: libraryMap.selectedId,
            isLinked: libraryMap.isLinked,
            unlink: libraryMap.isChanged && libraryMap.selectedId === null,
        },
    });

    const balance = useBalanceSuggestions({
        campaignId,
        participants: participants.list,
        allies: participants.allies,
        setParticipants: participants.setList,
        budget,
    });

    const enemyRaceId = useMemo(
        () => sharedEnemyRace(participants.list, entityStats),
        [participants.list, entityStats]
    );

    const fair = useFairBalance(
        participants.list,
        entityStats,
        battleId ? enemyRaceId : balance.race,
        hitModel
    );

    const xp = useXpBalance(participants.list, entityStats, budget);

    const playerCharacters = characters.filter(
        (c) => c.type === CharacterType.PLAYER && c.controlledBy !== null
    );

    const npcCharacters = characters.filter(
        (c) => c.type === CharacterType.NPC_HERO
    );

    return {
        campaignId,
        battleId,
        loading: loadingData,
        details: { data: formData, set: setFormData },
        data: {
            characters,
            units,
            races,
            entityStats,
            playerCharacters,
            npcCharacters,
            hpWord,
        },
        participants,
        placement,
        placementMap,
        placementTiles,
        placementReady,
        sizeOf,
        balance,
        form,
        mapEditor,
        libraryMap,
        fair,
        balanceKind,
        xp,
    };
}

export type BattleSetup = ReturnType<typeof useBattleSetup>;

function rosterOfStarted(
    order: BattleParticipant[]
): BattlePreparationParticipant[] {
    const groups = new Map<string, BattlePreparationParticipant>();

    for (const { basicInfo: b } of order) {
        if (b.isExtraTurnSlot) continue;

        const key = `${b.sourceType}:${b.sourceId}:${b.side}`;

        const group = groups.get(key);

        if (group) group.quantity = (group.quantity ?? 1) + 1;
        else
            groups.set(key, {
                id: b.sourceId,
                type: b.sourceType,
                side: b.side,
                quantity: 1,
            });
    }

    return [...groups.values()];
}

export function useBattleSetupInitial(campaignId: string, battleId: string) {
    const { data: battle, isFetchedAfterMount } = useBattle(campaignId, battleId, {
        pausePolling: true,
        checkOnMount: true,
    });

    const initial = useMemo<BattleSetupInitial | undefined>(
        () =>
            battle
                ? {
                      name: battle.name || '',
                      description: (battle.description as string) || '',
                      participants: battle.participants?.length
                          ? fromJson<BattlePreparationParticipant[]>(
                                battle.participants
                            )
                          : rosterOfStarted(battle.initiativeOrder ?? []),
                      map: battle.map ?? null,
                      mapRef: battle.mapRef ?? null,
                      status: battle.status,
                      turnTimerSeconds: battle.turnTimerSeconds ?? null,
                  }
                : undefined,
        [battle]
    );

    // the form copies these values once, so a remembered scene would be saved back over newer ones
    return { initial, loading: !isFetchedAfterMount };
}
