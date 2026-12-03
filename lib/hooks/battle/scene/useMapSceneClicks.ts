import {
    type Dispatch,
    type SetStateAction,
    useCallback,
    useMemo,
} from 'react';

import { useMapCellActions } from '@/lib/hooks/battle/map-tools/useMapCellActions';
import { useModeTools } from '@/lib/hooks/battle/modes/tools';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { useText } from '@/lib/i18n/use-text';
import { dispatchMapClick, mapClickHandlers } from '@/lib/utils/battle/grid';
import { type MapClick } from '@/lib/utils/battle/interaction';
import type { GridPoint } from '@/types/battle-grid';

type Input = Pick<
    BattleSceneValue,
    'battle' | 'actions' | 'toast' | 'intents' | 'select' | 'anyPending'
> & {
    scene: Parameters<typeof useMapCellActions>[0]['scene'];
    current: BattleSceneValue['turn']['current'];
    setHoverCell: Dispatch<SetStateAction<GridPoint | null>>;
    setPlacingId: (id: string | null) => void;
    modeTools: ReturnType<typeof useModeTools>;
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
    setHoverCell,
    setPlacingId,
    modeTools,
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
        setHoverCell,
        tools: {
            modeToolActive,
            modeClick: modeTools?.clickCell,
            stroke: commit,
            returnToStart,
        },
    });
}
