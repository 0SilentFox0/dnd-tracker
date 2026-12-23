'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { TabMarks } from './TabMarks';

import { revealInStrip } from '@/components/hud/reveal-in-strip';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const LINE_TRIGGER =
    'h-9 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0.5 data-[state=active]:border-hud-accent data-[state=active]:bg-transparent data-[state=active]:text-hud-ink';

interface StripTabItem {
    id: string;
    label: ReactNode;
    icon?: ReactNode;
    hint?: string;
    badge?: ReactNode;
    invalid?: boolean;
}

export function StripTabList({
    tabs,
    value,
    line,
    triggerClass,
    invalidLabel,
}: {
    tabs: StripTabItem[];
    value: string;
    line: boolean;
    triggerClass?: string;
    invalidLabel: string;
}) {
    const list = useRef<HTMLDivElement>(null);

    useEffect(() => {
        revealInStrip(
            list.current,
            list.current?.querySelector<HTMLElement>('[data-state="active"]')
        );
    }, [value]);

    return (
        <TabsList
            ref={list}
            className={cn(
                'hud-scroll-x flex h-auto w-full justify-start overflow-x-auto rounded-none bg-transparent',
                line
                    ? 'gap-5 p-0'
                    : 'gap-1 [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)] p-1.5 md:flex-wrap md:overflow-x-visible md:[mask-image:none]'
            )}
        >
            {tabs.map((tab) => (
                <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    title={tab.hint}
                    className={cn(
                        'hud-sc min-w-fit text-base text-hud-muted',
                        line ? LINE_TRIGGER : 'h-10 flex-1 px-2.5',
                        'shrink-0',
                        triggerClass
                    )}
                >
                    {tab.icon && (
                        <span
                            aria-hidden
                            className="inline-flex shrink-0 [&>svg]:size-[18px]"
                        >
                            {tab.icon}
                        </span>
                    )}
                    {tab.label}
                    <TabMarks
                        badge={tab.badge}
                        invalidLabel={tab.invalid ? invalidLabel : undefined}
                    />
                </TabsTrigger>
            ))}
        </TabsList>
    );
}
