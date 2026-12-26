'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';

interface CritPauseOptions {
    waiting: boolean | undefined;
    actorId: string | undefined;
    onResolved(seen: Set<number>): void;
    onCancelled(): void;
}

export function useCritPause({
    waiting,
    actorId,
    onResolved,
    onCancelled,
}: CritPauseOptions) {
    const scene = useBattleSceneData();

    const seenRef = useRef(new Set<number>());

    const critPending = !!scene.battle.pendingChoice;

    const resolved = useEffectEvent(onResolved);

    const cancelled = useEffectEvent(onCancelled);

    const settle = useEffectEvent(() => {
        const log = scene.readBattle()?.battleLog ?? [];

        if (
            log.some(
                (e) =>
                    !seenRef.current.has(e.actionIndex) && e.actorId === actorId
            )
        )
            resolved(seenRef.current);
        else cancelled();
    });

    useEffect(() => {
        if (waiting && !critPending) settle();
    }, [waiting, critPending]);

    return (seen: Set<number>) => {
        seenRef.current = seen;
    };
}
