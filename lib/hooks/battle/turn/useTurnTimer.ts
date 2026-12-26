'use client';

import { useEffect, useRef, useState } from 'react';

import { ApiError } from '@/lib/api/client';
import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useNextTurn } from '@/lib/hooks/battles';
import { useNow } from '@/lib/hooks/common';

const TICK_MS = 500;

const RETRY_MS = 5000;

const MAX_RETRIES = 5;

const silent = { onConflict: () => undefined };

// module-level: a layout remount (desktop/mobile switch, gate) must not resend the same turn
const sentTurns = new Map<string, string>();

export function useTurnCountdown(): {
    secondsLeft: number | null;
    totalSeconds: number | null;
} {
    const { battle, turn } = useBattleSceneData();

    const { turnStartedAt, turnTimerSeconds: seconds, status } = battle;

    const running =
        !!seconds &&
        status === BattleStatus.ACTIVE &&
        !!turnStartedAt &&
        !!turn.current;

    const now = useNow(TICK_MS, running);

    const secondsLeft = running
        ? Math.max(
              0,
              Math.ceil(
                  (seconds * 1000 - (now - new Date(turnStartedAt).getTime())) /
                      1000
              )
          )
        : null;

    return { secondsLeft, totalSeconds: running ? seconds : null };
}

export function useTurnTimer(): { secondsLeft: number | null } {
    const { campaignId, battleId, battle, viewer, turn } = useBattleSceneData();

    const { anyPending } = useBattleSceneStatus();

    const { mutate } = useNextTurn(campaignId, battleId, silent);

    const { secondsLeft } = useTurnCountdown();

    const mine =
        viewer.isDM ||
        (!!viewer.userId &&
            turn.current?.basicInfo.controlledBy === viewer.userId);

    const paused = !!battle.pendingChoice || anyPending;

    const expired = secondsLeft === 0 && mine && !paused;

    const turnKey = `${battle.currentTurnIndex}|${battle.turnStartedAt ?? ''}`;

    const [attempt, setAttempt] = useState(0);

    const failures = useRef({ turnKey: '', count: 0 });

    const retry = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(retry.current), []);

    useEffect(() => {
        if (!expired || sentTurns.get(battleId) === turnKey) return;

        sentTurns.set(battleId, turnKey);

        mutate(
            { auto: true },
            {
                onError: (error) => {
                    if (error instanceof ApiError && error.status === 409)
                        return;

                    sentTurns.delete(battleId);

                    const last = failures.current;

                    const count = last.turnKey === turnKey ? last.count + 1 : 1;

                    failures.current = { turnKey, count };

                    if (count <= MAX_RETRIES)
                        retry.current = setTimeout(
                            () => setAttempt((n) => n + 1),
                            RETRY_MS * count
                        );
                },
            }
        );
    }, [expired, battleId, turnKey, mutate, attempt]);

    return { secondsLeft };
}
