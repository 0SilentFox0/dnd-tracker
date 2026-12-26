'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { BookOpen, CalendarDays } from 'lucide-react';

import { LastGameSession } from './LastGameSession';

import { HudPanel, HudTileArt } from '@/components/hud/page';
import type { DmDashboardData } from '@/types/campaign/campaigns';

export function CampaignRecentSession({
    campaignId,
    session,
    gameSession = null,
}: {
    campaignId: string;
    session: DmDashboardData['latestSession'];
    gameSession?: DmDashboardData['lastGameSession'];
}) {
    const t = useTranslations('dashboard');

    const locale = useLocale();

    const date = session?.playedAt
        ? new Intl.DateTimeFormat(locale, {
              dateStyle: 'medium',
              timeZone: 'UTC',
          }).format(new Date(session.playedAt))
        : null;

    const base = `/campaigns/${campaignId}/dm/scenario`;

    return (
        <HudPanel
            className="hud-frame flex flex-col gap-2 overflow-hidden"
            data-tour="dashboard.recent-session"
        >
            <HudTileArt
                src="/dashboard/scene.webp"
                position="60% 60%"
                className="w-[58%]"
            />
            <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                {t('recentSession.title')}
            </h2>
            {gameSession && (
                <LastGameSession
                    campaignId={campaignId}
                    session={gameSession}
                />
            )}
            {session ? (
                <div className="max-w-[64%] space-y-1.5">
                    <h3 className="hud-book text-lg leading-snug font-medium break-words text-hud-ink">
                        <Link
                            href={`${base}/${session.id}`}
                            className="underline-offset-4 hover:underline"
                        >
                            {session.title}
                        </Link>
                    </h3>
                    {session.subtitle && (
                        <p className="line-clamp-2 text-sm leading-relaxed text-hud-bone">
                            {session.subtitle}
                        </p>
                    )}
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-hud-muted">
                        {session.lastChapter && (
                            <span
                                className="inline-flex min-w-0 items-center gap-1"
                                title={t('recentSession.lastChapter')}
                            >
                                <BookOpen
                                    aria-hidden
                                    className="size-3.5 shrink-0"
                                />
                                <span className="sr-only">
                                    {`${t('recentSession.lastChapter')}: `}
                                </span>
                                <span className="truncate text-hud-bone">
                                    {session.lastChapter.title}
                                </span>
                            </span>
                        )}
                        {date && session.playedAt && (
                            <time
                                dateTime={session.playedAt}
                                className="inline-flex items-center gap-1"
                            >
                                <CalendarDays
                                    aria-hidden
                                    className="size-3.5"
                                />
                                {date}
                            </time>
                        )}
                    </p>
                </div>
            ) : (
                !gameSession && (
                    <p className="max-w-[64%] text-sm text-hud-muted">
                        {t('recentSession.empty')}
                    </p>
                )
            )}
            {session?.nextChapter && (
                <Link
                    href={`${base}/${session.id}#sec-${session.nextChapter.id}`}
                    className="mt-1 flex min-h-10 items-center justify-between gap-2 rounded-lg bg-hud-page/60 px-3 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge-faint)] transition-colors hover:bg-hud-raised"
                >
                    <span className="min-w-0 truncate">
                        <span className="text-hud-muted">
                            {t('recentSession.nextChapter')}:{' '}
                        </span>
                        {session.nextChapter.title}
                    </span>
                    <span aria-hidden>→</span>
                </Link>
            )}
            {!session && !gameSession && (
                <Link
                    href={base}
                    className="inline-flex min-h-8 items-center text-sm font-medium text-hud-accent-fg underline-offset-4 hover:underline"
                >
                    {t('recentSession.openScenario')}
                </Link>
            )}
        </HudPanel>
    );
}
