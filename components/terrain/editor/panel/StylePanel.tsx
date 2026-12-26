import type { ReactNode } from 'react';

import { SideSheet } from '@/components/ui/side-sheet';

export const STYLE_PANEL_WIDTH = 'w-[320px]';

interface StylePanelProps {
    title: string;
    subtitle: string;
    closeLabel: string;
    open: boolean;
    inFlow: boolean;
    onOpenChange(open: boolean): void;
    children: ReactNode;
}

export function StylePanel({ title, subtitle, closeLabel, open, inFlow, onOpenChange, children }: StylePanelProps) {
    if (!open) return null;

    const body = (
        <div className="flex flex-col gap-3">
            <p className="text-sm text-hud-muted">{subtitle}</p>
            {children}
        </div>
    );

    if (!inFlow) {
        return (
            <SideSheet
                open
                onOpenChange={onOpenChange}
                title={title}
                closeLabel={closeLabel}
                className={`right-0 z-[60] ${STYLE_PANEL_WIDTH} max-w-full`}
            >
                {body}
            </SideSheet>
        );
    }

    return (
        <aside
            aria-label={title}
            className={`flex ${STYLE_PANEL_WIDTH} shrink-0 flex-col gap-3 overflow-y-auto bg-hud-panel p-3`}
        >
            <h2 className="text-base font-semibold text-hud-ink">{title}</h2>
            {body}
        </aside>
    );
}
