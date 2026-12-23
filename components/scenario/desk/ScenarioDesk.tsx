'use client';

import { type ReactNode, useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AtmoSilhouette } from './ornaments';

import { SideSheet } from '@/components/ui/side-sheet';
import { useTallSticky } from '@/lib/hooks/common';
import type { DeskLayout } from '@/lib/hooks/scenario';
import { closestBook, openerOrBar } from '@/lib/utils/scenario/sheet-focus';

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

    const [book, setBook] = useState<HTMLElement | null>(null);

    const {
        ref: measureRef,
        measured,
        scenesInDrawer,
        contextInDrawer,
    } = layout;

    // a picked section takes the focus, so the bar button does not get it back
    const picked = useRef<string | null>(null);

    const afterScenes = (opener: HTMLElement | null) => {
        const id = picked.current;

        picked.current = null;

        const section = id ? document.getElementById(`sec-${id}`) : null;

        if (!section) return openerOrBar(book)(opener);

        section.tabIndex = -1;

        return section;
    };

    const deskRef = useCallback(
        (el: HTMLElement | null) => {
            setBook(closestBook(el));
            measureRef(el);
        },
        [measureRef]
    );

    const showScenes = !focus && !scenesInDrawer;

    const showContext = !focus && !!zones.context && !contextInDrawer;

    const contextRef = useRef<HTMLElement>(null);

    useTallSticky(contextRef, showContext);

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
                        ref={contextRef}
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
                    returnFocus={afterScenes}
                >
                    <div
                        className="sd-sheet-body"
                        onClickCapture={(e) => {
                            picked.current =
                                (e.target as Element)
                                    .closest('.sd-sec')
                                    ?.getAttribute('data-sec') ?? null;
                        }}
                    >
                        {zones.scenes}
                    </div>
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
                    returnFocus={openerOrBar(book)}
                >
                    <div className="sd-sheet-body">{zones.context}</div>
                </SideSheet>
            )}
        </div>
    );
}
