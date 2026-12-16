'use client';

import type { ReactNode } from 'react';

import { HUD_FRAME_LIT, HUD_TILE } from '@/components/hud/surface';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface PanelTabItem {
    id: string;
    label: ReactNode;
    icon?: ReactNode;
    tour?: string;
}

export function PanelTabList({
    tabs,
    value,
    compact,
    triggerClass,
}: {
    tabs: PanelTabItem[];
    value: string;
    compact: boolean;
    triggerClass?: string;
}) {
    return (
        <TabsList
            data-slot="hud-tabs-list"
            data-compact={compact || undefined}
            className="grid h-auto w-full auto-cols-fr grid-flow-col justify-stretch gap-0.5 rounded-none bg-transparent p-0"
        >
            {tabs.map((tab) => (
                <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    data-tour={tab.tour}
                    title={compact ? String(tab.label) : undefined}
                    className={cn(
                        HUD_TILE,
                        'hud-sc h-[76px] min-w-0 flex-col gap-0.5 rounded-sm border-0 bg-transparent px-0 text-sm tracking-[.04em] text-hud-soft data-[state=active]:bg-transparent data-[state=active]:text-hud-ink',
                        compact && 'h-11',
                        !compact && value === tab.id && HUD_FRAME_LIT,
                        triggerClass
                    )}
                >
                    <span
                        aria-hidden
                        className={cn(
                            'inline-flex [&>svg]:size-[30px] [&>svg]:stroke-[1.5]',
                            compact && '[&>svg]:size-6'
                        )}
                    >
                        {tab.icon}
                    </span>
                    <span
                        className={cn(
                            'max-w-full truncate',
                            compact && 'sr-only'
                        )}
                    >
                        {tab.label}
                    </span>
                </TabsTrigger>
            ))}
        </TabsList>
    );
}
