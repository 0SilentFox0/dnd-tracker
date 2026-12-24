'use client';

import { type ReactNode, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { PanelTabList } from './PanelTabList';
import { RailTabList } from './RailTabList';
import { SheetTabList } from './SheetTabList';
import { StripTabList } from './StripTabList';

import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
    useActiveTabInView,
    useMediaQuery,
    useSmoothHeight,
    useSwipeTabs,
    useTabDirection,
} from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

export interface HudTab<T extends string = string> {
    id: T;
    label: ReactNode;
    content: ReactNode;
    invalid?: boolean;
    icon?: ReactNode;
    /** Native tooltip; needed when the label is visually hidden next to an icon */
    hint?: string;
    badge?: ReactNode;
    wide?: boolean;
    group?: string;
    hidden?: boolean;
    tour?: string;
}

export interface HudTabsStyles {
    content?: string;
    trigger?: string;
    variant?: 'default' | 'sheet' | 'rail' | 'panel' | 'line';
    /** Tabs fill a flex column parent; the active panel scrolls instead of the page */
    fill?: boolean;
    rail?: { from?: 'lg' | 'xl'; mobile?: 'row' | 'list' };
}

const RAIL_QUERY = {
    lg: '(min-width: 1024px)',
    xl: '(min-width: 1280px)',
} as const;

interface HudTabsProps<T extends string> {
    tabs: HudTab<T>[];
    value: T;
    onValueChange: (id: T) => void;
    header?: ReactNode;
    keepMounted?: boolean;
    styles?: HudTabsStyles;
}

export function HudTabs<T extends string>({
    tabs,
    value,
    onValueChange,
    header,
    keepMounted = false,
    styles = {},
}: HudTabsProps<T>) {
    const invalidLabel = useTranslations('common')('ui.hasErrors');

    const sheet = styles.variant === 'sheet';

    const rail = styles.variant === 'rail';

    const panel = styles.variant === 'panel';

    const line = styles.variant === 'line';

    const mounted = keepMounted || panel;

    const railFrom = styles.rail?.from ?? 'xl';

    const vertical = useMediaQuery(RAIL_QUERY[railFrom]) && rail;

    const shown = tabs.filter((tab) => !tab.hidden);

    const order = shown.map((tab) => tab.id);

    const dir = useTabDirection(order, value);

    const panels = useRef<HTMLDivElement>(null);

    const list = useActiveTabInView(value);

    useSmoothHeight(panels, sheet ? value : '');

    const swipe = useSwipeTabs(order, value, (id) => onValueChange(id as T));

    return (
        <Tabs
            data-slot="hud-tabs"
            className={cn(styles.fill && 'flex min-h-0 flex-1 flex-col')}
            value={value}
            onValueChange={(v) => onValueChange(v as T)}
            orientation={vertical ? 'vertical' : 'horizontal'}
        >
            {panel ? (
                <PanelTabList
                    tabs={shown}
                    value={value}
                    triggerClass={styles.trigger}
                />
            ) : rail ? (
                <>
                    {header}
                    <RailTabList
                        tabs={shown}
                        layout={{
                            from: railFrom,
                            vertical,
                            mobile: styles.rail?.mobile ?? 'row',
                        }}
                        triggerClass={styles.trigger}
                        invalidLabel={invalidLabel}
                    />
                </>
            ) : (
                <div
                    className={cn(
                        line ? 'shrink-0 border-b border-hud-rule' : 'sticky z-20',
                        line
                            ? null
                            : sheet
                              ? 'top-[calc(var(--shell-header-h)/var(--sheet-zoom,1)+var(--sheet-actions-h,0px))] border-b border-hud-rule bg-hud-page px-4 py-2'
                              : 'top-[env(safe-area-inset-top,0px)] border-b border-hud-rule bg-hud-page/[.97]'
                    )}
                >
                    {header}
                    {sheet ? (
                        <SheetTabList
                            tabs={shown}
                            value={value}
                            trigger={styles.trigger}
                            invalidLabel={invalidLabel}
                        />
                    ) : (
                        <StripTabList
                            listRef={list}
                            tabs={shown}
                            line={line}
                            triggerClass={styles.trigger}
                            invalidLabel={invalidLabel}
                        />
                    )}
                </div>
            )}
            <div
                ref={panels}
                data-slot="hud-tabs-panels"
                className={cn(
                    sheet && 'min-h-[55svh]',
                    styles.fill && 'min-h-0 flex-1 overflow-y-auto'
                )}
                {...(sheet ? swipe : {})}
            >
                {tabs.map((tab) => (
                    <TabsContent
                        key={tab.id}
                        value={tab.id}
                        data-tab-id={tab.id}
                        data-dir={sheet ? dir : undefined}
                        forceMount={mounted ? true : undefined}
                        {...(panel && { hidden: tab.id !== value })}
                        className={cn(
                            rail || panel
                                ? 'mt-0 py-1'
                                : line
                                  ? 'mt-0 py-3'
                                  : 'mt-0 px-4 py-3 [.hud-form-wide_&]:max-sm:px-0',
                            sheet && 'motion-panel',
                            mounted && 'data-[state=inactive]:hidden',
                            styles.content
                        )}
                    >
                        {tab.content}
                    </TabsContent>
                ))}
            </div>
        </Tabs>
    );
}
