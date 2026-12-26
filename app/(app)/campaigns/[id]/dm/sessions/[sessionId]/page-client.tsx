'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HudPage, HudPageHeader } from '@/components/hud/page';
import { SessionSummaryView } from '@/components/sessions/SessionSummaryView';
import { Button } from '@/components/ui/button';
import {
    useRetellSession,
    useSessionSummary,
    useSessionWhen,
} from '@/lib/hooks/sessions';
import type { SessionDetail } from '@/types/campaign/sessions';

export function SessionPageClient({
    campaignId,
    initial,
}: {
    campaignId: string;
    initial: SessionDetail;
}) {
    const t = useTranslations('session');

    const { data } = useSessionSummary(campaignId, initial.id, initial);

    const detail = data ?? initial;

    const retell = useRetellSession(campaignId, initial.id);

    const { date, duration } = useSessionWhen(
        detail.startedAt,
        detail.endedAt
    );

    const subtitle = [
        date,
        duration,
        detail.endReason === 'idle' ? t('detail.endedAuto') : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <HudPage width="narrow">
            <HudPageHeader
                title={detail.name}
                subtitle={subtitle}
                actions={
                    <Button asChild variant="outline">
                        <Link href={`/campaigns/${campaignId}`}>
                            {t('detail.back')}
                        </Link>
                    </Button>
                }
            />
            <SessionSummaryView
                detail={detail}
                retell={
                    detail.summary
                        ? {
                              run: () => retell.mutate(),
                              pending: retell.isPending,
                          }
                        : undefined
                }
            />
        </HudPage>
    );
}
