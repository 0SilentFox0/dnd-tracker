'use client';

import { useTranslations } from 'next-intl';
import { Clock } from 'lucide-react';

import { useGameClock } from '@/lib/hooks/campaigns';
import { clockParts } from '@/lib/utils/common/format/game-clock-format';

export function GameClockBadge({ campaignId }: { campaignId: string }) {
    const t = useTranslations('rest.clock');

    const { data } = useGameClock(campaignId);

    if (!data) return null;

    const { day, hh, mm } = clockParts(data.gameMinutes);

    return (
        <span
            className="inline-flex items-center gap-1 text-sm text-hud-muted"
            title={t('label')}
        >
            <Clock className="size-4" aria-hidden />
            {t('badge', { day, time: `${hh}:${mm}` })}
        </span>
    );
}
