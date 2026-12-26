'use client';

import { type ReactNode, useState } from 'react';
import { ChevronUp, PanelLeft, X } from 'lucide-react';

import { StylePanel } from '@/components/terrain/editor/panel/StylePanel';
import { ToolPanelHeader } from '@/components/terrain/editor/panel/ToolPanelHeader';
import { Button } from '@/components/ui/button';
import { SideSheet } from '@/components/ui/side-sheet';
import type { EditorLayout } from '@/lib/hooks/terrain';

export interface ToolsLayoutLabels {
    open: string;
    close: string;
    expand: string;
    collapse: string;
}

interface MapEditorShellProps {
    layout: EditorLayout;
    tools: {
        open: boolean;
        onOpenChange(open: boolean): void;
        labels: ToolsLayoutLabels;
        /** Blocks the ribbon and the panels; the header actions and the canvas stay with the caller. */
        locked?: boolean;
    };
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

export function MapEditorShell({ layout, tools, header, alert, toolPanel, style, children }: MapEditorShellProps) {
    const [peekExpanded, setPeekExpanded] = useState(false);

    const inline = layout === 'wide' || layout === 'desktop';

    const phone = layout === 'phone';

    const { locked } = tools;

    const panel = (
        <>
            {toolPanel.header && <ToolPanelHeader {...toolPanel.header} />}
            {toolPanel.body}
        </>
    );

    return (
        <>
            <header className={`flex w-full min-w-0 items-center ${phone ? 'gap-1' : 'gap-3'} border-b border-hud-faint-deco bg-hud-panel px-3 py-2 ${inline ? 'flex-wrap' : 'flex-nowrap'}`}>
                <div className={`flex min-w-0 items-center gap-2 ${phone ? 'shrink' : 'shrink-0'}`}>
                    <Button variant="ghost" size="icon" aria-label={header.closeLabel} onClick={header.onClose}>
                        <X aria-hidden />
                    </Button>
                    {layout === 'tablet' && (
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label={tools.labels.open}
                            aria-expanded={tools.open}
                            onClick={() => tools.onOpenChange(!tools.open)}
                        >
                            <PanelLeft aria-hidden />
                        </Button>
                    )}
                    <h1 className="min-w-0 max-w-48 truncate text-base font-semibold text-hud-ink">{header.title}</h1>
                    {!phone && (
                        <span className="rounded-lg border border-hud-faint-deco px-2 py-0.5 text-xs text-hud-muted">
                            {header.modeLabel}
                        </span>
                    )}
                </div>
                {!phone && <div inert={locked} className="min-w-0 flex-1 overflow-x-auto">{header.ribbon}</div>}
                <div className={`ml-auto flex shrink-0 items-center ${phone ? 'gap-1' : 'gap-2'}`}>{header.actions}</div>
            </header>
            {alert}
            <div className="flex min-h-0 flex-1 gap-2 p-2">
                {inline && (
                    <aside inert={locked} className="flex w-[300px] shrink-0 flex-col gap-3 overflow-y-auto bg-hud-panel p-3">
                        {panel}
                    </aside>
                )}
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
                        <div inert={locked} className="flex flex-col gap-3">
                            {style.body}
                        </div>
                    </StylePanel>
                )}
            </div>
            {layout === 'tablet' && tools.open && (
                <SideSheet
                    open
                    side="left"
                    onOpenChange={tools.onOpenChange}
                    title={tools.labels.open}
                    closeLabel={tools.labels.close}
                    className="z-[60] w-[320px] max-w-full"
                >
                    <div inert={locked} className="flex flex-col gap-3">{panel}</div>
                </SideSheet>
            )}
            {phone && (
                <>
                    <section
                        aria-label={tools.labels.open}
                        className="flex shrink-0 flex-col border-t border-hud-faint-deco bg-hud-panel"
                    >
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-expanded={peekExpanded}
                            aria-label={peekExpanded ? tools.labels.collapse : tools.labels.expand}
                            onClick={() => setPeekExpanded((v) => !v)}
                            className="self-center"
                        >
                            <ChevronUp aria-hidden className={peekExpanded ? 'rotate-180' : undefined} />
                        </Button>
                        <div
                            data-testid="tool-sheet-body"
                            inert={locked}
                            className={`flex flex-col gap-3 overflow-y-auto px-3 pb-3 ${peekExpanded ? 'max-h-[55vh]' : 'max-h-24'}`}
                        >
                            {panel}
                        </div>
                    </section>
                    <nav inert={locked} aria-label={header.modeLabel} className="shrink-0 overflow-x-auto border-t border-hud-faint-deco bg-hud-panel p-2">
                        {header.ribbon}
                    </nav>
                </>
            )}
        </>
    );
}
