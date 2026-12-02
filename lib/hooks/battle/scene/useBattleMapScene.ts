'use client';

import { useMemo, useState } from 'react';

import { useFollowTurnSetting } from '@/lib/hooks/battle/camera/useFollowTurnSetting';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/battle-map-scene';
import {
    useBattleScene,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneIntents,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useMapSceneClicks } from '@/lib/hooks/battle/scene/useMapSceneClicks';
import { useMapSceneModel } from '@/lib/hooks/battle/scene/useMapSceneModel';
import { useMapSceneTools } from '@/lib/hooks/battle/scene/useMapSceneTools';
import { useMapSceneView } from '@/lib/hooks/battle/scene/useMapSceneView';
import type { SystemFx } from '@/lib/utils/battle/fx';
import type { GridPoint } from '@/types/battle-grid';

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

export function useBattleMapScene(fx?: SystemFx): BattleMapScene | null {
    const {
        battle,
        viewer,
        turn: { current, isMyTurn },
        roster: { hero },
        select,
        campaignId,
        effects,
    } = useBattleSceneData();

    const { actions, anyPending } = useBattleSceneActions();

    const { intents } = useBattleSceneIntents();

    const { tileChunks, tileVersion, selectedId, toast } = useBattleScene();

    const { mapAim } = intents;

    const [hoverCell, setHoverCell] = useState<GridPoint | null>(null);

    const { isDM } = viewer;

    const { followEnabled, followTurn } = useFollowTurn(isDM);

    const map = battle.map ?? null;

    const {
        modeTools,
        modeToolActive,
        placing,
        placingId,
        setPlacingId,
        terrainTool,
        fogTool,
        weatherTool,
        motionTool,
        backgroundTool,
        doors,
        mapUpdate,
        placement,
        closeTools,
    } = useMapSceneTools({
        battle,
        viewer,
        campaignId,
        actions,
        toast,
        current,
        isMyTurn,
    });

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

    const view = useMapSceneView({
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
        setHoverCell,
        setPlacingId,
        modeTools,
        modeToolActive,
        commit: terrainTool.commit,
    });

    if (!map || !scene || !view) return null;

    return {
        battle,
        viewer,
        ...(tileChunks && { tileChunks }),
        ...(tileVersion !== undefined && { tileVersion }),
        map,
        participants: scene.participants,
        view,
        followTurn,
        actions: mapActions,
        placement,
        closeTools,
        terrainTool: isDM ? terrainTool : null,
        fogTool,
        modeTools,
        weatherTool,
        motionTool,
        backgroundTool,
        mapUpdate,
        doors,
        edgesLinked: !!battle.mapRef,
    };
}
