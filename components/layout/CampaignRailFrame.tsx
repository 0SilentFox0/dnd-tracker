'use client';

import type { ReactNode } from 'react';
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
import {
    activeRailKey,
    isFlyout,
    type RailEntry,
    type RailGroup,
} from '@/lib/utils/campaigns/rail-model';

const toView = (
    entry: RailEntry,
    names: Record<string, string>
): RailViewEntry =>
    isFlyout(entry)
        ? {
              key: entry.key,
              icon: RAIL_ICONS[entry.key],
              label: names[entry.key] ?? entry.key,
              items: entry.items.map((i) => ({
                  ...i,
                  icon: RAIL_ICONS[i.key],
                  label: names[i.key] ?? i.key,
              })),
          }
        : {
              ...entry,
              icon: RAIL_ICONS[entry.key],
              label: names[entry.key] ?? entry.key,
          };

export function CampaignRailFrame({
    rail,
    children,
}: {
    rail: { groups: RailGroup[]; labels: RailLabels; names: Record<string, string> };
    children: ReactNode;
}) {
    const pathname = usePathname();

    if (isRailHiddenRoute(pathname)) return <>{children}</>;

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
        <div data-rail-frame className="flex min-w-0">
            <aside className="sticky top-[var(--shell-header-h)] hidden h-[calc(100dvh-var(--shell-header-h))] w-[var(--side-rail-w)] shrink-0 overflow-y-auto border-r border-hud-rule md:block">
                <SideRail {...props} />
            </aside>
            <div className="min-w-0 flex-1 max-md:pb-[var(--rail-bottom-h)]">
                {children}
            </div>
            <BottomBar {...props} />
        </div>
    );
}
