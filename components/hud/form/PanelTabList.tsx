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
    onSelect,
    triggerClass,
}: {
    tabs: PanelTabItem[];
    value: string;
    compact: boolean;
    onSelect: (id: string) => void;
    triggerClass?: string;
}) {
    if (compact)
        return (
            <div
                role="toolbar"
                data-slot="hud-tabs-list"
                data-compact
                className="grid h-auto w-full auto-cols-fr grid-flow-col justify-stretch gap-0.5"
            >
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        data-tour={tab.tour}
                        aria-label={String(tab.label)}
                        title={String(tab.label)}
                        onClick={() => onSelect(tab.id)}
                        className={cn(
                            HUD_TILE,
                            'hud-sc inline-flex h-11 min-w-0 cursor-pointer flex-col items-center justify-center rounded-sm border-0 bg-transparent px-0 text-hud-soft',
                            triggerClass
                        )}
                    >
                        <span
                            aria-hidden
                            className="inline-flex [&>svg]:size-6 [&>svg]:stroke-[1.5]"
                        >
                            {tab.icon}
                        </span>
                    </button>
                ))}
            </div>
        );

    return (
        <TabsList
            data-slot="hud-tabs-list"
            className="grid h-auto w-full auto-cols-fr grid-flow-col justify-stretch gap-0.5 rounded-none bg-transparent p-0"
        >
            {tabs.map((tab) => (
                <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    data-tour={tab.tour}
                    className={cn(
                        HUD_TILE,
                        'hud-sc h-[76px] min-w-0 flex-col gap-0.5 rounded-sm border-0 bg-transparent px-0 text-sm tracking-[.04em] text-hud-soft data-[state=active]:bg-transparent data-[state=active]:text-hud-ink',
                        value === tab.id && HUD_FRAME_LIT,
                        triggerClass
                    )}
                >
                    <span
                        aria-hidden
                        className={cn(
                            'inline-flex [&>svg]:size-[30px] [&>svg]:stroke-[1.5]'
                        )}
                    >
                        {tab.icon}
                    </span>
                    <span className="max-w-full truncate">
                        {tab.label}
                    </span>
                </TabsTrigger>
            ))}
        </TabsList>
    );
}
