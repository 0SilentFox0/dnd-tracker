'use client';

import type { CSSProperties, ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { BottomBar } from '@/components/hud/shell/BottomBar';
import type {
    RailLabels,
    RailViewEntry,
    RailViewGroup,
} from '@/components/hud/shell/rail-types';
import { SideRail } from '@/components/hud/shell/SideRail';
import { isRailHiddenRoute } from '@/components/layout/game-shell-route';
import { RAIL_ICONS } from '@/lib/constants/rail-icons';
import { createStorageFlag, useStorageValue } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    activeRailKey,
    isFlyout,
    type RailEntry,
    type RailGroup,
} from '@/lib/utils/campaigns/rail-model';

const expandedStore = createStorageFlag('campaign-rail-expanded', false);

const toView = (
    entry: RailEntry,
    names: Record<string, string>
): RailViewEntry => {
    const decorate = <T extends { key: string }>(e: T) => ({
        ...e,
        icon: RAIL_ICONS[e.key] ?? RAIL_ICONS.overview,
        label: names[e.key] ?? e.key,
    });

    return isFlyout(entry)
        ? { ...decorate(entry), items: entry.items.map(decorate) }
        : decorate(entry);
};

export function CampaignRailFrame({
    rail,
    children,
}: {
    rail: { groups: RailGroup[]; labels: RailLabels; names: Record<string, string> };
    children: ReactNode;
}) {
    const pathname = usePathname();

    const expanded = useStorageValue(expandedStore, false);

    const hidden = isRailHiddenRoute(pathname);

    const view: RailViewGroup[] = rail.groups.map((g) => ({
        id: g.id,
        entries: g.entries.map((e) => toView(e, rail.names)),
    }));

    const props = {
        groups: view,
        activeKey: activeRailKey(pathname, rail.groups),
        labels: rail.labels,
    };

    return (
        <div
            data-rail-frame
            className="flex min-w-0"
            style={{ '--side-rail-w': expanded ? '14rem' : '4.5rem' } as CSSProperties}
        >
            {!hidden && (
            <aside className="print:hidden sticky top-[var(--shell-header-h)] hidden h-[calc(100dvh-var(--shell-header-h))] w-[var(--side-rail-w)] shrink-0 overflow-y-auto border-r border-hud-rule md:block">
                <SideRail
                    {...props}
                    home={{ href: '/campaigns', icon: RAIL_ICONS.home }}
                    expansion={{
                        expanded,
                        onToggle: () => expandedStore.set(!expanded),
                    }}
                />
            </aside>
            )}
            <div
                className={cn(
                    'min-w-0 flex-1',
                    !hidden && 'max-md:pb-[var(--rail-bottom-h)]'
                )}
            >
                {children}
            </div>
            {!hidden && <BottomBar {...props} />}
        </div>
    );
}
