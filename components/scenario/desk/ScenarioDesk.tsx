'use client';

import { type ReactNode, useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AtmoSilhouette } from './ornaments';

import { SideSheet } from '@/components/ui/side-sheet';
import type { DeskLayout } from '@/lib/hooks/scenario';

type SheetState = { open: boolean; onOpenChange: (open: boolean) => void };

type Props = {
    zones: { scenes: ReactNode; context?: ReactNode };
    focus: boolean;
    layout: DeskLayout;
    sheets?: { scenes?: SheetState; context?: SheetState };
    children: ReactNode;
};

const CLOSED: SheetState = { open: false, onOpenChange: () => {} };

export function ScenarioDesk({
    zones,
    focus,
    layout,
    sheets,
    children,
}: Props) {
    const scenesSheet = sheets?.scenes ?? CLOSED;

    const contextSheet = sheets?.context ?? CLOSED;

    const t = useTranslations('scenarioDesk');

    // sheets portal into the book so they inherit its themed tokens
    const [book, setBook] = useState<HTMLElement | null>(null);

    const {
        ref: measureRef,
        measured,
        scenesInDrawer,
        contextInDrawer,
    } = layout;

    const deskRef = useCallback(
        (el: HTMLElement | null) => {
            setBook(el?.closest<HTMLElement>('.scenario-book') ?? null);
            measureRef(el);
        },
        [measureRef]
    );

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
                    <aside
                        className="sd-zone sd-zone-scenes"
                        aria-label={t('scenes.title')}
                    >
                        {zones.scenes}
                    </aside>
                )}
                <div className="sd-center sd-panel">{children}</div>
                {showContext && (
                    <aside
                        className="sd-zone sd-zone-context"
                        aria-label={t('panel.title')}
                    >
                        {/* its effects fetch: wait to know it is not a drawer */}
                        {measured && zones.context}
                    </aside>
                )}
            </div>
            {!focus && scenesInDrawer && (
                <SideSheet
                    side="left"
                    workbench
                    container={book}
                    open={scenesSheet.open}
                    onOpenChange={scenesSheet.onOpenChange}
                    title={t('scenes.title')}
                    closeLabel={t('sheet.close')}
                    className="w-[min(360px,100vw)]"
                >
                    <div className="sd-sheet-body">{zones.scenes}</div>
                </SideSheet>
            )}
            {!focus && zones.context && contextInDrawer && (
                <SideSheet
                    workbench
                    container={book}
                    open={contextSheet.open}
                    onOpenChange={contextSheet.onOpenChange}
                    title={t('panel.title')}
                    closeLabel={t('sheet.close')}
                    className="w-[min(360px,100vw)]"
                >
                    <div className="sd-sheet-body">{zones.context}</div>
                </SideSheet>
            )}
        </div>
    );
}
