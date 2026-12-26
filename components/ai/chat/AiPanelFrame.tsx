'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ResizeHandle } from './AiResizeHandle';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { AiThreadMode } from '@/lib/constants/platform/ai';
import { useAiPanelWidth } from '@/lib/hooks/ai';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';

export interface AiPanelView {
    embedded?: boolean;
    open?: boolean;
}

export function AiPanelFrame({
    mode,
    view,
    onClose,
    children,
}: {
    mode: AiThreadMode;
    view?: AiPanelView;
    onClose: () => void;
    children: ReactNode;
}) {
    const { embedded = false, open = true } = view ?? {};

    const t = useTranslations('ai');

    const desktop = useMediaQuery(DESKTOP_QUERY);

    const panel = useAiPanelWidth();

    if (embedded)
        return (
            <div className="@container flex h-full min-h-0 flex-col">
                {children}
            </div>
        );

    if (!desktop) {
        return (
            <ResponsiveDialog
                open={open}
                onOpenChange={(open) => !open && onClose()}
                title={t(`modes.${mode}`)}
                hud
            >
                <div className="h-[70dvh]">{children}</div>
            </ResponsiveDialog>
        );
    }

    return (
        <aside
            data-slot="ai-panel"
            data-side="right"
            data-state={open ? 'open' : 'closed'}
            inert={!open}
            aria-label={t('panel.ariaLabel')}
            style={
                {
                    '--ai-panel-w': `${panel.width}px`,
                    width: 'var(--ai-panel-w)',
                } as CSSProperties
            }
            className="@container fixed top-[var(--app-header-h)] right-0 bottom-0 z-40 flex flex-col border-l bg-background p-3 shadow-xl"
        >
            <ResizeHandle panel={panel} />
            {children}
        </aside>
    );
}
