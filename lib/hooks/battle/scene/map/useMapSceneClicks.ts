import { useCallback, useMemo } from 'react';

import type { ToolSlot } from '@/lib/hooks/battle/look';
import { useMapCellActions } from '@/lib/hooks/battle/map-tools/useMapCellActions';
import type { CellStore } from '@/lib/hooks/battle/scene/map/cell-store';
import type { BattleSceneRun, BattleSceneValue } from '@/lib/hooks/battle/types';
import { useText } from '@/lib/i18n/react/use-text';
import { dispatchMapClick, mapClickHandlers } from '@/lib/utils/battle/grid';
import { type MapClick } from '@/lib/utils/battle/interaction';

type Input = Pick<
    BattleSceneValue,
    'battle' | 'toast' | 'intents' | 'select' | 'anyPending'
> & {
    actions: Pick<BattleSceneRun, 'move'>;
    scene: Parameters<typeof useMapCellActions>[0]['scene'];
    current: BattleSceneValue['turn']['current'];
    hoverCell: CellStore;
    setPlacingId: (id: string | null) => void;
    toolSlot: ToolSlot | null;
    modeToolActive: boolean;
    commit: Parameters<typeof useMapCellActions>[0]['tools']['stroke'];
};

export function useMapSceneClicks({
    scene,
    current,
    battle,
    actions,
    toast,
    intents,
    select,
    anyPending,
    hoverCell,
    setPlacingId,
    toolSlot,
    modeToolActive,
    commit,
}: Input) {
    const text = useText();

    const { requestAttack, mapAim, mapPick } = intents;

    const { show } = toast;

    const { currentRound, currentTurnIndex } = battle;

    const { mutate: move } = actions.move;

    const handle = useMemo(() => {
        const handlers = mapClickHandlers({
            current,
            turn: { round: currentRound, index: currentTurnIndex },
            aim: mapAim,
            pick: mapPick,
            move,
            requestAttack,
            show: (reason) => show(text(reason)),
            select,
            arm: setPlacingId,
        });

        return (click: MapClick) => dispatchMapClick(handlers, click);
    }, [
        move,
        requestAttack,
        show,
        text,
        select,
        setPlacingId,
        current,
        currentRound,
        currentTurnIndex,
        mapAim,
        mapPick,
    ]);

    const returnToStart = useCallback(() => {
        const to = current?.battleData.turnStartPosition;

        if (current && to)
            move({
                participantId: current.basicInfo.id,
                to,
                returnToStart: true,
            });
    }, [move, current]);

    return useMapCellActions({
        scene,
        handle,
        anyPending,
        hoverCell,
        tools: {
            modeToolActive,
            modeClick: toolSlot?.clickCell,
            stroke: commit,
            returnToStart,
        },
    });
}
