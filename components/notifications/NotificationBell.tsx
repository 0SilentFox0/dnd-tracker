'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Bell, Images, Swords } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import {
    NOTIFICATION_ROW as ROW,
    NotificationList,
} from '@/components/notifications/NotificationList';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useJoinBattle, useWatchShow } from '@/lib/hooks/campaigns';
import { useMarkMyRead, useMyNotifications } from '@/lib/hooks/notifications';

export function NotificationBell() {
    const t = useTranslations('common.notificationCenter');

    const [open, setOpen] = useState(false);

    const [now, setNow] = useState(() => Date.now());

    const query = useMyNotifications();

    const events = query.data ?? [];

    const { markRead } = useMarkMyRead();

    const { href: battleHref } = useJoinBattle();

    const { href: showHref } = useWatchShow();

    const live = !!battleHref || !!showHref;

    const count = events.length;

    return (
        <>
            <HudIconButton
                className="relative"
                aria-label={t('bell')}
                onClick={() => {
                    setNow(Date.now());
                    setOpen(true);
                }}
            >
                <Bell className="size-5" />
                {count > 0 && (
                    <span
                        data-testid="bell-count"
                        className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-hud-accent px-1 text-sm leading-4 text-hud-accent-ink"
                    >
                        {count}
                    </span>
                )}
                {count === 0 && live && (
                    <span
                        data-testid="bell-live"
                        className="absolute top-0.5 right-0.5 size-2 rounded-full bg-hud-accent"
                    />
                )}
            </HudIconButton>
            <ResponsiveDialog
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
                hud
            >
                <div className="space-y-4">
                    {live && (
                        <section>
                            <h3 className="hud-label">{t('liveNow')}</h3>
                            {battleHref && (
                                <Link
                                    href={battleHref}
                                    className={ROW}
                                    onClick={() => setOpen(false)}
                                >
                                    <Swords className="size-5" />
                                    {t('joinBattle')}
                                </Link>
                            )}
                            {showHref && (
                                <Link
                                    href={showHref}
                                    className={ROW}
                                    onClick={() => setOpen(false)}
                                >
                                    <Images className="size-5" />
                                    {t('watchShow')}
                                </Link>
                            )}
                        </section>
                    )}
                    <section>
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="hud-label">{t('events')}</h3>
                            {events.length > 0 && (
                                <HudButton
                                    onClick={() => void markRead({ all: true })}
                                >
                                    {t('markAll')}
                                </HudButton>
                            )}
                        </div>
                        <NotificationList
                            query={query}
                            now={now}
                            onOpen={(id) => {
                                void markRead({ ids: [id] });
                                setOpen(false);
                            }}
                        />
                    </section>
                </div>
            </ResponsiveDialog>
        </>
    );
}
