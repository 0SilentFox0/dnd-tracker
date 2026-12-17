'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { HudPage, HudPageHeader } from '@/components/hud/page';
import { SessionSummaryView } from '@/components/sessions/SessionSummaryView';
import { Button } from '@/components/ui/button';
import { useRetellSession, useSessionSummary } from '@/lib/hooks/sessions';
import { sessionMinutes } from '@/lib/utils/sessions/duration';
import type { SessionDetail } from '@/types/sessions';

export function SessionPageClient({
    campaignId,
    initial,
}: {
    campaignId: string;
    initial: SessionDetail;
}) {
    const t = useTranslations('session');

    const locale = useLocale();

    const { data } = useSessionSummary(campaignId, initial.id, initial);

    const detail = data ?? initial;

    const retell = useRetellSession(campaignId, initial.id);

    const date = new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(detail.startedAt));

    const minutes = detail.endedAt
        ? sessionMinutes(detail.startedAt, detail.endedAt)
        : null;

    const duration =
        minutes === null
            ? null
            : minutes >= 60
              ? t('card.duration', {
                    hours: Math.floor(minutes / 60),
                    minutes: minutes % 60,
                })
              : t('card.durationMinutes', { minutes });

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
