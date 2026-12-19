'use client';

import type { ReactNode } from 'react';
import { X } from 'lucide-react';

import { StylePanel } from './StylePanel';
import { ToolPanelHeader } from './ToolPanelHeader';

import { Button } from '@/components/ui/button';

interface MapEditorShellProps {
    header: {
        title: string;
        modeLabel: string;
        closeLabel: string;
        onClose(): void;
        ribbon: ReactNode;
        actions: ReactNode;
    };
    alert?: ReactNode;
    toolPanel: { header: Parameters<typeof ToolPanelHeader>[0] | null; body: ReactNode };
    style?: {
        title: string;
        subtitle: string;
        closeLabel: string;
        open: boolean;
        inFlow: boolean;
        onOpenChange(open: boolean): void;
        body: ReactNode;
    };
    children: ReactNode;
}

export function MapEditorShell({ header, alert, toolPanel, style, children }: MapEditorShellProps) {
    return (
        <>
            <header className="flex flex-wrap items-center gap-3 border-b border-hud-faint-deco bg-hud-panel px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                    <Button variant="ghost" size="icon" aria-label={header.closeLabel} onClick={header.onClose}>
                        <X aria-hidden />
                    </Button>
                    <h1 className="max-w-48 truncate text-base font-semibold text-hud-ink">{header.title}</h1>
                    <span className="rounded-lg border border-hud-faint-deco px-2 py-0.5 text-xs text-hud-muted">
                        {header.modeLabel}
                    </span>
                </div>
                {header.ribbon}
                <div className="ml-auto flex items-center gap-2">{header.actions}</div>
            </header>
            {alert}
            <div className="flex min-h-0 flex-1 gap-2 p-2">
                <aside className="flex w-[300px] shrink-0 flex-col gap-3 overflow-y-auto bg-hud-panel p-3">
                    {toolPanel.header && <ToolPanelHeader {...toolPanel.header} />}
                    {toolPanel.body}
                </aside>
                {children}
                {style && (
                    <StylePanel
                        title={style.title}
                        subtitle={style.subtitle}
                        closeLabel={style.closeLabel}
                        open={style.open}
                        inFlow={style.inFlow}
                        onOpenChange={style.onOpenChange}
                    >
                        {style.body}
                    </StylePanel>
                )}
            </div>
        </>
    );
}
