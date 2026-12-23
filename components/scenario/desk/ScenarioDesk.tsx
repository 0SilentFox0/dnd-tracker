'use client';

import { type ReactNode, useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AtmoSilhouette } from './ornaments';

import { SideSheet } from '@/components/ui/side-sheet';
import { useDeskLayout } from '@/lib/hooks/scenario';

type Props = {
    zones: { scenes: ReactNode; context?: ReactNode };
    focus: boolean;
    scenesOpen?: boolean;
    onScenesOpenChange?: (open: boolean) => void;
    contextOpen?: boolean;
    onContextOpenChange?: (open: boolean) => void;
    children: ReactNode;
};

const noop = () => {};

export function ScenarioDesk({
    zones,
    focus,
    scenesOpen = false,
    onScenesOpenChange = noop,
    contextOpen = false,
    onContextOpenChange = noop,
    children,
}: Props) {
    const t = useTranslations('scenarioDesk');

    // sheets portal into the book so they inherit its themed tokens
    const [book, setBook] = useState<HTMLElement | null>(null);

    const deskRef = useCallback(
        (el: HTMLElement | null) =>
            setBook(el?.closest<HTMLElement>('.scenario-book') ?? null),
        []
    );

    const { scenesInDrawer, contextInDrawer } = useDeskLayout();

    const showScenes = !focus && !scenesInDrawer;

    const showContext = !focus && !!zones.context && !contextInDrawer;

    return (
        <div
            ref={deskRef}
            className="sd-desk"
            data-focus={focus || undefined}
        >
            <div className="sd-atmo-wrap" aria-hidden>
                <AtmoSilhouette position="top" />
                <AtmoSilhouette position="bottom" />
            </div>
            <div
                className="sd-grid"
                data-ctx={zones.context ? 'on' : 'none'}
            >
                {showScenes && (
                    <aside className="sd-zone sd-zone-scenes">
                        {zones.scenes}
                    </aside>
                )}
                <main className="sd-center sd-panel">{children}</main>
                {showContext && (
                    <aside className="sd-zone sd-zone-context">
                        {zones.context}
                    </aside>
                )}
            </div>
            {!focus && scenesInDrawer && (
                <SideSheet
                    side="left"
                    container={book}
                    open={scenesOpen}
                    onOpenChange={onScenesOpenChange}
                    title={t('scenes.title')}
                    closeLabel={t('sheet.close')}
                    className="w-[min(360px,100vw)]"
                >
                    <div className="sd-sheet-body">{zones.scenes}</div>
                </SideSheet>
            )}
            {!focus && zones.context && contextInDrawer && (
                <SideSheet
                    container={book}
                    open={contextOpen}
                    onOpenChange={onContextOpenChange}
                    title={t('panel.title')}
                    closeLabel={t('sheet.close')}
                    className="right-0 w-[min(360px,100vw)]"
                >
                    <div className="sd-sheet-body">{zones.context}</div>
                </SideSheet>
            )}
        </div>
    );
}
