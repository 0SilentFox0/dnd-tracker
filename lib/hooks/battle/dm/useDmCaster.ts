'use client';

import { useState } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { BattleParticipant } from '@/types/battle';

export function useDmCaster() {
    const { battle } = useBattleSceneData();

    const [casterId, setCasterId] = useState<string | null>(null);

    const caster =
        battle.initiativeOrder.find((p) => p.basicInfo.id === casterId) ?? null;

    return {
        caster,
        select: (p: BattleParticipant) => setCasterId(p.basicInfo.id),
    };
}
