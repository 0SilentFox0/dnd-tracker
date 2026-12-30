'use client';

import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale } from 'next-intl';

import { BottomBar } from '@/components/hud/shell/BottomBar';
import type {
    RailLabels,
    RailViewEntry,
    RailViewGroup,
} from '@/components/hud/shell/rail-types';
import { SideRail } from '@/components/hud/shell/SideRail';
import { BrandMark } from '@/components/landing/parts';
import {
    isRailHiddenRoute,
    shouldUseGameShell,
} from '@/components/layout/game-shell-route';
import { AbbreviationsInfoDialog } from '@/components/layout/header/AbbreviationsInfoDialog';
import {
    RAIL_CAMPAIGN_COOKIE,
    RAIL_EXPANDED_COOKIE,
} from '@/lib/constants/campaign/rail';
import { RAIL_ICONS } from '@/lib/constants/campaign/rail-icons';
import { NOTIFICATION_RAIL_TYPES } from '@/lib/constants/platform/notifications';
import { BRAND, LANDING_PATH } from '@/lib/constants/platform/site';
import { usePublishCampaignNav } from '@/lib/hooks/help';
import { useNotifications } from '@/lib/hooks/notifications';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import {
    activeRailKey,
    isFlyout,
    type RailEntry,
    type RailGroup,
} from '@/lib/utils/campaigns/rail-model';
import { hasUnread } from '@/lib/utils/notifications/select';
import type { PlayerNotification } from '@/types/platform/notifications';

interface Rail {
    groups: RailGroup[];
    labels: RailLabels;
    names: Record<string, string>;
    campaignId: string;
    notifyCampaignId?: string;
    isDM: boolean;
}

const persistCookie = (name: string, value: string) => {
    document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

const toView = (
    entry: RailEntry,
    names: Record<string, string>,
    notifications: PlayerNotification[] | undefined
): RailViewEntry => {
    const decorate = <T extends { key: string }>(e: T) => ({
        ...e,
        icon: RAIL_ICONS[e.key] ?? RAIL_ICONS.overview,
        label: names[e.key] ?? e.key,
        unread: hasUnread(notifications, NOTIFICATION_RAIL_TYPES[e.key] ?? []),
    });

    return isFlyout(entry)
        ? { ...decorate(entry), items: entry.items.map(decorate) }
        : decorate(entry);
};

const railProps = (
    rail: Rail,
    pathname: string,
    notifications: PlayerNotification[] | undefined
) => {
    const groups: RailViewGroup[] = rail.groups.map((g) => ({
        id: g.id,
        entries: g.entries.map((e) => toView(e, rail.names, notifications)),
    }));

    const helpHref = `/campaigns/${rail.campaignId}/help`;

    // the public knowledge base is the same Help entry
    const inHelp = [helpHref, '/help'].some(
        (href) => pathname === href || pathname.startsWith(`${href}/`)
    );

    return {
        groups,
        activeKey: activeRailKey(pathname, rail.groups),
        labels: rail.labels,
        help: {
            href: helpHref,
            icon: RAIL_ICONS.help,
            label: rail.labels.help,
            active: inHelp,
        },
    };
};

function SkipLink({ label }: { label: string }) {
    return (
        <a
            href="#campaign-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:border focus:border-hud-accent focus:bg-hud-panel focus:px-3 focus:py-2 focus:text-hud-accent-fg"
        >
            {label}
        </a>
    );
}

export function CampaignRailFrame({
    rail,
    initialExpanded,
    children,
}: {
    rail: Rail;
    initialExpanded: boolean;
    children: ReactNode;
}) {
    const pathname = usePathname();

    usePublishCampaignNav(rail);

    useEffect(() => {
        persistCookie(RAIL_CAMPAIGN_COOKIE, rail.campaignId);
    }, [rail.campaignId]);

    const [expanded, setExpanded] = useState(initialExpanded);

    const inShell = shouldUseGameShell(pathname);

    const locale = useLocale() as Locale;

    const hidden = isRailHiddenRoute(pathname);

    const { data: notifications } = useNotifications(
        rail.notifyCampaignId ?? '',
        { enabled: !!rail.notifyCampaignId }
    );

    const props = railProps(rail, pathname, notifications);

    return (
        <div
            data-rail-frame
            data-rail-bar={hidden ? undefined : ''}
            className="flex min-w-0"
            style={{ '--side-rail-w': expanded ? '14rem' : '4.5rem' } as CSSProperties}
        >
            {!hidden && <SkipLink label={rail.labels.skip} />}
            {!hidden && (
                <aside
                    data-side-rail
                    className={cn(
                        'print:hidden sticky hidden w-[var(--side-rail-w)] bg-hud-page shrink-0 overflow-x-hidden overflow-y-auto transition-[width] duration-[var(--motion-base)] ease-[var(--ease-out)] motion-reduce:transition-none md:block',
                        'after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:w-px after:bg-hud-rule',
                        inShell
                            ? 'top-0 h-dvh after:top-[var(--rail-top)]'
                            : 'top-[var(--rail-top)] h-[calc(100dvh-var(--rail-top))] after:top-0'
                    )}
                >
                    <SideRail
                        {...props}
                        home={{ href: '/campaigns', icon: RAIL_ICONS.home }}
                        settings={{
                            href: '/settings/preferences',
                            icon: RAIL_ICONS.settings,
                            label: rail.labels.settings,
                            active: pathname.startsWith('/settings/'),
                        }}
                        brand={{
                            href: LANDING_PATH[locale] ?? '/',
                            label: BRAND.name,
                            mark: <BrandMark className="size-10 shrink-0" />,
                        }}
                        expansion={{
                            expanded,
                            onToggle: () => {
                                persistCookie(
                                    RAIL_EXPANDED_COOKIE,
                                    expanded ? '0' : '1'
                                );
                                setExpanded(!expanded);
                            },
                        }}
                    />
                </aside>
            )}
            <div
                id="campaign-content"
                tabIndex={-1}
                className={cn(
                    'min-w-0 flex-1 outline-none',
                    !hidden && 'max-md:pb-[var(--rail-bottom-h)]'
                )}
            >
                {children}
            </div>
            {!hidden && (
                <BottomBar
                    {...props}
                    extra={<AbbreviationsInfoDialog row />}
                />
            )}
        </div>
    );
}
