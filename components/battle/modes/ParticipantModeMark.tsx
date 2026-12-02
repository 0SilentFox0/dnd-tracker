'use client';

import { modeUiOf } from './registry';

import { useBattleSceneData } from '@/lib/hooks/battle';

export function ParticipantModeMark({ className }: { className?: string }) {
    const Mark = modeUiOf(useBattleSceneData().battle.map)?.ParticipantMark;

    return Mark ? <Mark className={className} /> : null;
}
