'use client';

import { useState } from 'react';

import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useOptionalNotify } from '@/lib/hooks/common';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export interface SegmentTarget {
    id: string;
    hp: number;
    maxHp: number;
    ac: number;
}

export function useSegmentTargets(
    attacker: BattleParticipant | null,
    attack: BattleAttack | null,
    onDone?: () => void
) {
    const scene = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const notify = useOptionalNotify();

    const [busy, setBusy] = useState(false);

    const list: SegmentTarget[] = Object.entries(
        scene.battle.map?.wallSegments ?? {}
    ).map(([id, s]) => ({ id, hp: s.hp, maxHp: s.maxHp, ac: s.ac }));

    const hit = async (segmentId: string) => {
        if (!attacker || !attack || busy) return;

        setBusy(true);

        try {
            await actions.attack.mutateAsync({
                attackerId: attacker.basicInfo.id,
                targetSegmentId: segmentId,
                attackId: attack.id ?? attack.name,
                offHand: attack.hand === 'off' || undefined,
                serverRoll: true,
                damageRolls: [],
            });

            onDone?.();
        } catch (e) {
            notify(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(false);
        }
    };

    return { list, busy, hit };
}
