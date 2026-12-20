'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import { useNow } from '@/lib/hooks/common';
import { useActiveSession } from '@/lib/hooks/sessions';
import { formatElapsed } from '@/lib/utils/sessions/elapsed';

export function GameSessionPill({ campaignId }: { campaignId: string }) {
    const t = useTranslations('session.button');

    const session = useActiveSession(campaignId).data?.session ?? null;

    const now = useNow(60_000, !!session);

    if (!session) return null;

    return (
        <HudPill tone="accent">
            {t('live', { time: formatElapsed(session.startedAt, now) })}
        </HudPill>
    );
}
