'use client';

import { memo } from 'react';

import { HealthBar, Portrait } from '@/components/battle/hud';
import { ParticipantModeMark } from '@/components/battle/modes';
import type { BattleParticipant } from '@/types/battle';

interface ParticipantSummaryProps {
    participant: BattleParticipant;
    marked: boolean;
    scale: string | null;
    badge: string | null;
}

export const ParticipantSummary = memo(function ParticipantSummary({
    participant,
    marked,
    scale,
    badge,
}: ParticipantSummaryProps) {
    const { currentHp, maxHp } = participant.combatStats;

    return (
        <div className="flex items-center gap-3">
            <Portrait participant={participant} size={44} />
            <div className="min-w-0 flex-1">
                <div className="text-base leading-tight font-medium break-words text-hud-ink">
                    {participant.basicInfo.name}
                    {marked && (
                        <ParticipantModeMark className="ml-1 inline size-4 text-[var(--hud-muted)]" />
                    )}
                </div>
                <div className="hud-num text-sm font-bold text-hud-soft">
                    {currentHp}/{maxHp}
                </div>
                <HealthBar exact participant={participant} className="mt-1" />
                {scale && (
                    <div
                        className="text-xs break-words text-[var(--hud-muted)]"
                        data-testid="balance-scale"
                    >
                        {scale}
                    </div>
                )}
                {badge && (
                    <div
                        className="text-xs break-words text-[var(--hud-muted)]"
                        data-testid="legendary-badge"
                    >
                        {badge}
                    </div>
                )}
            </div>
        </div>
    );
});
