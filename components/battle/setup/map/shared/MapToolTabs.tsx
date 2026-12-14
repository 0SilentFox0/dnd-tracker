'use client';

import { type RefObject } from 'react';
import { ArrowUp, type LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { prefersReducedMotion } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

export interface ToolTabItem {
    id: string;
    label: string;
    icon: LucideIcon;
    disabled?: boolean;
    title?: string;
}

export interface ToolTabGroup {
    key: string;
    label: string;
    items: ToolTabItem[];
}

const GROUP_LABEL = 'col-span-2 px-1 pt-1 hud-label';

const TRIGGER =
    'flex h-11 min-w-0 flex-row items-center justify-start gap-2 rounded-lg border border-hud-rule px-2 text-left text-xs leading-tight text-hud-muted data-[state=active]:border-hud-accent data-[state=active]:bg-hud-panel-2 data-[state=active]:text-hud-ink';

export function MapToolTabs({
    groups,
    active,
    ariaLabel,
    scrollRoot,
    toolsLabel,
}: {
    groups: ToolTabGroup[];
    active: string;
    ariaLabel: string;
    scrollRoot: RefObject<HTMLElement | null>;
    toolsLabel: string;
}) {
    const current = groups
        .flatMap((g) => g.items)
        .find((item) => item.id === active);

    const ActiveIcon = current?.icon;

    return (
        <>
            <TabsList
                aria-label={ariaLabel}
                className="grid h-auto w-full grid-cols-2 gap-1 rounded-lg bg-hud-panel p-1"
            >
                {groups.map(({ key, label, items }) =>
                    items.length ? (
                        <div key={key} className="contents">
                            <span className={GROUP_LABEL}>{label}</span>
                            {items.map(
                                ({
                                    id,
                                    label,
                                    icon: Icon,
                                    disabled,
                                    title,
                                }) => (
                                    <TabsTrigger
                                        key={id}
                                        type="button"
                                        value={id}
                                        title={title ?? label}
                                        aria-disabled={disabled || undefined}
                                        className={cn(
                                            TRIGGER,
                                            disabled && 'opacity-60'
                                        )}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0"
                                        />
                                        <span className="min-w-0 truncate">
                                            {label}
                                        </span>
                                    </TabsTrigger>
                                )
                            )}
                        </div>
                    ) : null
                )}
            </TabsList>
            <div
                data-testid="tool-tabs-bar"
                className="sticky top-0 z-20 mt-2 flex h-10 items-center justify-between gap-2 rounded-lg border border-hud-rule bg-hud-panel px-2"
            >
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-hud-ink">
                    {ActiveIcon && (
                        <ActiveIcon
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0"
                        />
                    )}
                    <span className="truncate">{current?.label}</span>
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 shrink-0 gap-1 px-2 text-xs"
                    onClick={() =>
                        scrollRoot.current?.scrollTo?.({
                            top: 0,
                            behavior: prefersReducedMotion()
                                ? 'auto'
                                : 'smooth',
                        })
                    }
                >
                    {toolsLabel}
                    <ArrowUp
                        aria-hidden="true"
                        variant="ghost"
                        size="sm"
                        className="h-7 shrink-0 gap-1 px-2 text-xs"
                    />
                </Button>
            </div>
        </>
    );
}
