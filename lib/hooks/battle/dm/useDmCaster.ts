'use client';

import { useState } from 'react';

import { useBattleScene } from '@/lib/hooks/battle/scene/useBattleScene';
import type { BattleParticipant } from '@/types/battle';

export function useDmCaster() {
    const { battle } = useBattleScene();

    const [casterId, setCasterId] = useState<string | null>(null);

    const caster =
        battle.initiativeOrder.find((p) => p.basicInfo.id === casterId) ?? null;

    return {
        caster,
        select: (p: BattleParticipant) => setCasterId(p.basicInfo.id),
    };
}
