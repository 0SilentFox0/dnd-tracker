import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';

import type {
    BattleSceneChrome,
    BattleSceneDialogs,
    BattleSceneValue,
} from '@/lib/hooks/battle/types';

function useStableDialogs({
    awaitingDm,
    resultScreen,
}: BattleSceneDialogs): BattleSceneDialogs {
    const latest = useRef({ awaitingDm, resultScreen });

    useLayoutEffect(() => {
        latest.current = { awaitingDm, resultScreen };
    });

    const setAwaitingOpen = useCallback(
        (open: boolean) => latest.current.awaitingDm.setOpen(open),
        []
    );

    const setResultOpen = useCallback(
        (open: boolean) => latest.current.resultScreen.setOpen(open),
        []
    );

    const awaitingOpen = awaitingDm.open;

    const resultOpen = resultScreen.open;

    return useMemo(
        () => ({
            awaitingDm: { open: awaitingOpen, setOpen: setAwaitingOpen },
            resultScreen: { open: resultOpen, setOpen: setResultOpen },
        }),
        [awaitingOpen, resultOpen, setAwaitingOpen, setResultOpen]
    );
}

export function useBattleSceneChromeValue(
    value: BattleSceneValue
): BattleSceneChrome {
    const { connection, selectedId, playerView, logHistory } = value;

    const dialogs = useStableDialogs(value.dialogs);

    const { message, show, dismiss } = value.toast;

    const toast = useMemo(
        () => ({ message, show, dismiss }),
        [message, show, dismiss]
    );

    const { fx, show: showResult } = value.result;

    const result = useMemo(
        () => ({ fx, show: showResult }),
        [fx, showResult]
    );

    const { open, focus, show: showLog, close } = value.log;

    const log = useMemo(
        () => ({ open, focus, show: showLog, close }),
        [open, focus, showLog, close]
    );

    return useMemo(
        () => ({
            dialogs,
            connection,
            playerView,
            selectedId,
            toast,
            result,
            log,
            logHistory,
        }),
        [
            dialogs,
            connection,
            playerView,
            selectedId,
            toast,
            result,
            log,
            logHistory,
        ]
    );
}
