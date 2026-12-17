'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { sessionMinutes } from '@/lib/utils/sessions/duration';
import type { DmDashboardData } from '@/types/campaigns';

type StatKey = 'battles' | 'victories' | 'downed' | 'levelUps' | 'quests';

type GameSession = NonNullable<DmDashboardData['lastGameSession']>;

export function LastGameSession({
    campaignId,
    session,
}: {
    campaignId: string;
    session: GameSession;
}) {
    const t = useTranslations('session.card');

    const locale = useLocale();

    const date = new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(session.endedAt));

    const minutes = sessionMinutes(session.startedAt, session.endedAt);

    const duration =
        minutes >= 60
            ? t('duration', {
                  hours: Math.floor(minutes / 60),
                  minutes: minutes % 60,
              })
            : t('durationMinutes', { minutes });

    const h = session.headline;

    const stats = h
        ? ([
              { key: 'battles', value: h.battles },
              { key: 'victories', value: h.victories },
              { key: 'downed', value: h.downed },
              { key: 'levelUps', value: h.levelUps },
              { key: 'quests', value: h.questsCompleted },
          ] satisfies { key: StatKey; value: number }[]).filter(
              (stat) => stat.value > 0
          )
        : [];

    return (
        <div
            className="max-w-[64%] space-y-1.5"
            data-testid="last-game-session"
        >
            <h3 className="hud-book text-lg leading-snug font-medium break-words text-hud-ink">
                <Link
                    href={`/campaigns/${campaignId}/dm/sessions/${session.id}`}
                    className="underline-offset-4 hover:underline"
                >
                    {session.name}
                </Link>
            </h3>
            <p className="text-xs text-hud-muted">
                <time dateTime={session.endedAt}>{date}</time> · {duration}
            </p>
            {stats.length > 0 && (
                <dl className="flex flex-wrap gap-x-4 gap-y-1">
                    {stats.map((stat) => (
                        <div
                            key={stat.key}
                            className="flex items-baseline gap-1"
                        >
                            <dd className="text-sm font-medium text-hud-ink">
                                {stat.value}
                            </dd>
                            <dt className="text-xs text-hud-muted">
                                {t(stat.key)}
                            </dt>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}
