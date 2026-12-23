import { useEffect, useMemo } from 'react';

import { useFxImpacts } from '@/lib/hooks/battle/fx/useFxImpacts';
import type { CellStore } from '@/lib/hooks/battle/scene/cell-store';
import { createMapHoverSource } from '@/lib/hooks/battle/scene/map-hover';
import type { SystemFx } from '@/lib/utils/battle/fx';
import { checkReturnToStart, composeMapView } from '@/lib/utils/battle/grid';
import type { deriveMapScene, MapAim } from '@/lib/utils/battle/interaction';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

type Scene = NonNullable<ReturnType<typeof deriveMapScene>>;

type ViewParams = Parameters<typeof composeMapView>[0];

const NO_HOVER: ViewParams['hover'] = { cell: null, preview: null };

export function useMapSceneView({
    scene,
    map,
    rules,
    current,
    canAct,
    order,
    aim,
    hoverCell,
    pendingStroke,
    fx,
    effects,
    round,
    modeView,
    camera,
}: {
    scene: Scene | null;
    map: BattleMapConfig | null;
    rules: ViewParams['rules'];
    current: BattleParticipant | null | undefined;
    canAct: boolean;
    order: BattleParticipant[];
    aim: MapAim | null;
    hoverCell: CellStore;
    pendingStroke: ViewParams['overlay']['pendingStroke'];
    fx?: SystemFx;
    effects: ViewParams['overlay']['effects'];
    round: number;
    modeView: ViewParams['overlay']['mode'];
    camera: { isDM: boolean; follow: boolean; selfId?: string };
}) {
    const impactFor = useFxImpacts(fx);

    const hover = useMemo(
        () =>
            scene && map
                ? createMapHoverSource(hoverCell, {
                      scene,
                      map,
                      rules,
                      current: current ?? null,
                      aim,
                  })
                : null,
        [scene, map, rules, current, aim, hoverCell]
    );

    const onAimHover = aim?.onHover;

    useEffect(() => {
        if (!hover || !onAimHover) return;

        const publish = () =>
            onAimHover(hover.get().preview ? hoverCell.get() : null);

        publish();

        return hover.subscribe(publish);
    }, [hover, hoverCell, onAimHover]);

    const returnId = useMemo(
        () =>
            canAct &&
            map &&
            current &&
            !current.battleData.reserved &&
            checkReturnToStart(map, order, current).ok
                ? current.basicInfo.id
                : null,
        [canAct, map, order, current]
    );

    const composedView = useMemo(() => {
        if (!scene || !map) return null;

        return composeMapView({
            scene,
            map,
            rules: rules,
            current: current ?? null,
            hover: NO_HOVER,
            overlay: {
                returnId,
                pendingStroke,
                impactFor,
                effects,
                round,
                mode: modeView,
            },
        });
    }, [
        scene,
        map,
        rules,
        pendingStroke,
        current,
        returnId,
        impactFor,
        effects,
        round,
        modeView,
    ]);

    return useMemo(
        () =>
            composedView && hover
                ? {
                      ...composedView,
                      hover,
                      camera: {
                          follow: camera.isDM ? camera.follow : true,
                          selfId: camera.selfId ?? null,
                          isDM: camera.isDM,
                      },
                  }
                : null,
        [composedView, hover, camera.isDM, camera.follow, camera.selfId]
    );
}
