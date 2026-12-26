'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { QueryState } from '@/components/common/states';
import { NOTIFICATION_ICONS } from '@/components/notifications/notification-icons';
import type { useMyNotifications } from '@/lib/hooks/notifications';
import { formatRelative } from '@/lib/utils/common/format/relative-time';

export const NOTIFICATION_ROW =
    'ds-interactive flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-hud-ink';

export function NotificationList({
    query,
    now,
    onOpen,
}: {
    query: ReturnType<typeof useMyNotifications>;
    now: number;
    onOpen(id: string): void;
}) {
    const t = useTranslations('common.notificationCenter');

    const tType = useTranslations('common.notifications');

    const locale = useLocale();

    return (
        <QueryState
            query={query}
            empty={<p className="py-2 text-sm text-hud-muted">{t('empty')}</p>}
        >
            {(list) => (
                <ul>
                    {list.map((n) => (
                        <li key={n.id}>
                            <Link
                                href={n.href}
                                className={NOTIFICATION_ROW}
                                onClick={() => onOpen(n.id)}
                            >
                                {NOTIFICATION_ICONS[n.type]}
                                <span className="min-w-0 flex-1">
                                    <span className="block">
                                        {tType(n.type)}
                                    </span>
                                    <span className="block truncate text-xs text-hud-muted">
                                        {n.campaignName}
                                        {' · '}
                                        {formatRelative(
                                            n.createdAt,
                                            locale,
                                            now
                                        )}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </QueryState>
    );
}
