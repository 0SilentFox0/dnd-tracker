'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import type { BattleParticipant } from '@/types/battle';

interface OffMapBadgeProps {
    participant: BattleParticipant;
    className?: string;
}

export function OffMapBadge({ participant, className }: OffMapBadgeProps) {
    const t = useTranslations('battle.offMap');

    const state = offMapOf(participant);

    if (!state) return null;

    return (
        <HudPill tone="meta" className={className}>
            <span data-off-map={state.mode}>{t(state.mode)}</span>
        </HudPill>
    );
}
