'use client';

import { Fragment, type ReactNode } from 'react';

import { TabMarks } from './TabMarks';

import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const RAIL_TRIGGER =
    'h-10 justify-start rounded-lg border-transparent px-3 text-left hover:bg-hud-raised data-[state=active]:border-transparent data-[state=active]:bg-transparent data-[state=active]:text-hud-ink data-[state=active]:shadow-[inset_2px_0_0_var(--hud-accent)]';

interface RailTabItem {
    id: string;
    label: ReactNode;
    icon?: ReactNode;
    badge?: ReactNode;
    group?: string;
    invalid?: boolean;
}

export function RailTabList({
    tabs,
    layout: { from, vertical, mobile },
    triggerClass,
    invalidLabel,
}: {
    tabs: RailTabItem[];
    layout: { from: 'lg' | 'xl'; vertical: boolean; mobile: 'row' | 'list' };
    triggerClass?: string;
    invalidLabel: string;
}) {
    return (
        <TabsList
            data-slot="hud-tabs-list"
            data-rail-from={from}
            className={cn(
                'flex h-auto w-full justify-start bg-transparent p-1.5',
                vertical
                    ? 'sticky top-[calc(var(--shell-header-h)+64px)] flex-col items-stretch gap-0.5 self-start p-0'
                    : mobile === 'list'
                      ? 'flex-col items-stretch gap-0.5 p-0'
                      : 'hud-scroll-x gap-1 overflow-x-auto'
            )}
        >
            {tabs.map((tab, i) => (
                <Fragment key={tab.id}>
                    {tab.group && tab.group !== tabs[i - 1]?.group && (
                        <span
                            role="presentation"
                            className={cn(
                                'hud-sc px-3 pt-3 pb-1 text-xs text-hud-soft first:pt-0',
                                !vertical && mobile === 'row' && 'hidden'
                            )}
                        >
                            {tab.group}
                        </span>
                    )}
                    <TabsTrigger
                        value={tab.id}
                        className={cn(
                            'hud-sc h-10 min-w-fit shrink-0 text-base text-hud-muted',
                            vertical || mobile === 'list'
                                ? RAIL_TRIGGER
                                : 'flex-1 px-2.5',
                            triggerClass
                        )}
                    >
                        {tab.icon && (
                            <span
                                aria-hidden
                                className="mr-2.5 inline-flex shrink-0 [&>svg]:size-4"
                            >
                                {tab.icon}
                            </span>
                        )}
                        {tab.label}
                        <TabMarks
                            badge={tab.badge}
                            invalidLabel={
                                tab.invalid ? invalidLabel : undefined
                            }
                        />
                    </TabsTrigger>
                </Fragment>
            ))}
        </TabsList>
    );
}
