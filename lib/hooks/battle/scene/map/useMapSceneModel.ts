import { useMemo } from 'react';

import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { turnStartDue } from '@/lib/hooks/battle/turn/turn-start-check';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import {
    deriveMapScene,
    type MapSceneActor,
    type MapSceneMode,
} from '@/lib/utils/battle/interaction';
import { NO_ORDER } from '@/lib/utils/battle/view';

type Input = Pick<
    BattleSceneValue,
    'battle' | 'viewer' | 'anyPending' | 'selectedId' | 'intents'
> & {
    current: BattleSceneValue['turn']['current'];
    isMyTurn: boolean;
    placing: boolean;
    placingId: string | null;
    toolActive: boolean;
};

export function useMapSceneModel({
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
}: Input) {
    const { mapAim, mapPick, attackReady } = intents;

    const { isDM } = viewer;

    const map = battle.map ?? null;

    const order = battle.initiativeOrder ?? NO_ORDER;

    const gateDue =
        !!current &&
        turnStartDue(
            { ...battle, initiativeOrder: order },
            current.basicInfo.id
        );

    const canAct =
        isMyTurn &&
        !anyPending &&
        !!current &&
        !gateDue &&
        !hasOpenChecks(order);

    const actor = useMemo<MapSceneActor>(
        () => ({ current, viewer, canAct, isMyTurn, isDM, attackReady }),
        [current, viewer, canAct, isMyTurn, isDM, attackReady]
    );

    const mode = useMemo<MapSceneMode>(
        () => ({ placing, placingId, toolActive, aim: mapAim, pick: mapPick }),
        [placing, placingId, toolActive, mapAim, mapPick]
    );

    const { view: modeView } = useModeView();

    const scene = useMemo(
        () =>
            map
                ? deriveMapScene({
                      map,
                      rules: battle.rules,
                      participants: order,
                      selectedId,
                      actor,
                      mode,
                      modeView,
                  })
                : null,
        [map, battle.rules, order, selectedId, actor, mode, modeView]
    );

    return { scene, order, canAct, modeView };
}
