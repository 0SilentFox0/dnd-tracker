'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Bell, Gift, Images, Swords } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import { NOTIFICATION_ICONS } from '@/components/notifications/notification-icons';
import { WhatsNewDialog } from '@/components/onboarding/WhatsNewDialog';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useJoinBattle, useWatchShow } from '@/lib/hooks/campaigns';
import { useMarkMyRead, useMyNotifications } from '@/lib/hooks/notifications';
import { useWhatsNew } from '@/lib/hooks/onboarding';
import { formatRelative } from '@/lib/utils/common/relative-time';

const ROW =
    'ds-interactive flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-hud-ink';

export function NotificationBell() {
    const t = useTranslations('common.notificationCenter');

    const tType = useTranslations('common.notifications');

    const locale = useLocale();

    const [open, setOpen] = useState(false);

    const [now, setNow] = useState(() => Date.now());

    const [whatsNewOpen, setWhatsNewOpen] = useState(false);

    const { data: events = [] } = useMyNotifications();

    const { markRead } = useMarkMyRead();

    const { unseen } = useWhatsNew();

    const { href: battleHref } = useJoinBattle();

    const { href: showHref } = useWatchShow();

    const live = !!battleHref || !!showHref;

    const count = events.length + unseen.length;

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
                        {events.length === 0 ? (
                            <p className="py-2 text-sm text-hud-muted">
                                {t('empty')}
                            </p>
                        ) : (
                            <ul>
                                {events.map((n) => (
                                    <li key={n.id}>
                                        <Link
                                            href={n.href}
                                            className={ROW}
                                            onClick={() => {
                                                void markRead({ ids: [n.id] });
                                                setOpen(false);
                                            }}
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
                    </section>
                    <HudButton
                        className={`${ROW} w-full`}
                        onClick={() => {
                            setOpen(false);
                            setWhatsNewOpen(true);
                        }}
                    >
                        <Gift className="size-5" />
                        {unseen.length > 0
                            ? t('whatsNewCount', { count: unseen.length })
                            : t('whatsNewRead')}
                    </HudButton>
                </div>
            </ResponsiveDialog>
            <WhatsNewDialog
                open={whatsNewOpen}
                onOpenChange={setWhatsNewOpen}
            />
        </>
    );
}
