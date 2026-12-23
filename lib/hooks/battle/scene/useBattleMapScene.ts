'use client';

import { useMemo, useState } from 'react';

import { useFollowTurnSetting } from '@/lib/hooks/battle/camera/useFollowTurnSetting';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/battle-map-scene';
import { createCellStore } from '@/lib/hooks/battle/scene/cell-store';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useMapSceneClicks } from '@/lib/hooks/battle/scene/useMapSceneClicks';
import { useMapSceneModel } from '@/lib/hooks/battle/scene/useMapSceneModel';
import { useMapSceneTools } from '@/lib/hooks/battle/scene/useMapSceneTools';
import { useMapSceneView } from '@/lib/hooks/battle/scene/useMapSceneView';
import type { SystemFx } from '@/lib/utils/battle/fx';
import {
    withoutDmSensors,
    withoutHiddenZones,
} from '@/lib/utils/battle/spell/hidden-zones';

export type { BattleMapScene };

function useFollowTurn(isDM: boolean) {
    const { follow: followEnabled, setFollow } = useFollowTurnSetting();

    const followTurn = useMemo(
        () =>
            isDM
                ? {
                      on: followEnabled,
                      toggle: () => setFollow(!followEnabled),
                  }
                : null,
        [isDM, followEnabled, setFollow]
    );

    return { followEnabled, followTurn };
}

function useMapSceneSources() {
    const data = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { anyPending, pending } = useBattleSceneStatus();

    const { intents } = useBattleSceneIntents();

    const { selectedId, toast } = useBattleSceneChrome();

    return { data, actions, anyPending, pending, intents, selectedId, toast };
}

export function useBattleMapScene(fx?: SystemFx): BattleMapScene | null {
    const {
        data: {
            battle,
            viewer,
            turn: { current, isMyTurn },
            roster: { hero },
            select,
            campaignId,
            effects,
            tileChunks,
            tileVersion,
        },
        actions,
        anyPending,
        pending,
        intents,
        selectedId,
        toast,
    } = useMapSceneSources();

    const { mapAim } = intents;

    const [hoverCell] = useState(createCellStore);

    const { isDM } = viewer;

    const { followEnabled, followTurn } = useFollowTurn(isDM);

    const map = battle.map ?? null;

    const tools = useMapSceneTools({
        battle,
        viewer,
        campaignId,
        actions,
        pending,
        toast,
        current,
        isMyTurn,
    });

    const {
        modeTools,
        toolSlot,
        modeToolActive,
        terrainTool,
        placing,
        placingId,
    } = tools;

    const toolActive = terrainTool.active || modeToolActive;

    const { scene, order, canAct, modeView } = useMapSceneModel({
        battle,
        viewer,
        current,
        isMyTurn,
        anyPending,
        selectedId,
        intents,
        placing,
        placingId,
        toolActive,
    });

    const { view, hover } = useMapSceneView({
        scene,
        map,
        rules: battle.rules,
        current,
        canAct,
        order,
        aim: mapAim,
        hoverCell,
        pendingStroke: terrainTool.pending,
        fx,
        effects,
        round: battle.currentRound,
        modeView,
        camera: { isDM, follow: followEnabled, selfId: hero?.basicInfo.id },
    });

    const mapActions = useMapSceneClicks({
        scene,
        current,
        battle,
        actions,
        toast,
        intents,
        select,
        anyPending,
        hoverCell,
        setPlacingId: tools.setPlacingId,
        toolSlot,
        modeToolActive,
        commit: terrainTool.commit,
    });

    const shownMap = useMemo(
        () =>
            map
                ? withoutDmSensors(
                      withoutHiddenZones(map, viewer, order),
                      viewer,
                      order
                  )
                : map,
        [map, viewer, order]
    );

    if (!map || !shownMap || !scene || !view || !hover) return null;

    return {
        battle,
        viewer,
        ...(tileChunks && { tileChunks }),
        ...(tileVersion !== undefined && { tileVersion }),
        map: shownMap,
        participants: scene.participants,
        view,
        hover,
        followTurn,
        actions: mapActions,
        placement: tools.placement,
        closeTools: tools.closeTools,
        terrainTool: isDM ? terrainTool : null,
        fogTool: tools.fogTool,
        modeTools,
        lookTool: tools.lookTool,
        weatherTool: tools.weatherTool,
        lightTool: tools.lightTool,
        motionTool: tools.motionTool,
        moveColorTool: tools.moveColorTool,
        backgroundTool: tools.backgroundTool,
        mapUpdate: tools.mapUpdate,
        doors: tools.doors,
        edgesLinked: !!battle.mapRef,
    };
}
