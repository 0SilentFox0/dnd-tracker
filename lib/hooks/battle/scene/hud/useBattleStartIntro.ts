'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import type { BattleStatus } from '@/lib/constants/battle';
import { useFxEnabled } from '@/lib/hooks/battle/fx/useFxEnabled';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { introKey, shouldPlayIntro } from '@/lib/utils/battle/intro';

function readSeen(key: string) {
    try {
        return window.sessionStorage.getItem(key) !== null;
    } catch {
        return false;
    }
}

function markSeen(key: string) {
    try {
        window.sessionStorage.setItem(key, '1');
    } catch {
        // storage blocked: the intro may replay on reload
    }
}

export function useBattleStartIntro() {
    const {
        battle,
        roster: { allies, enemies },
    } = useBattleSceneData();

    const { userEnabled, motionAllowed } = useFxEnabled();

    const [playing, setPlaying] = useState(false);

    const prev = useRef<BattleStatus | null>(null);

    const latest = useRef({ battle, userEnabled, motionAllowed });

    useLayoutEffect(() => {
        latest.current = { battle, userEnabled, motionAllowed };
    });

    const { status } = battle;

    useLayoutEffect(() => {
        const {
            battle: b,
            userEnabled: fxEnabled,
            motionAllowed: m,
        } = latest.current;

        const key = introKey(b.id);

        const play = shouldPlayIntro({
            prevStatus: prev.current,
            status,
            round: b.currentRound,
            actionCount: b.battleLog?.length ?? 0,
            seen: readSeen(key),
            fxEnabled,
            reducedMotion: !m,
        });

        prev.current = status;

        if (!play) return;

        markSeen(key);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- must flip before paint, on a status transition only
        setPlaying(true);
    }, [status]);

    const finish = useCallback(() => setPlaying(false), []);

    return {
        playing,
        finish,
        summary: {
            title: battle.name,
            allies: allies.length,
            enemies: enemies.length,
        },
    };
}
