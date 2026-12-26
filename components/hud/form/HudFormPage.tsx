import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

import { HudFormAside, HudFormSide } from './HudFormSide';

import '@/components/hud/hud.css';
import { HUD_SURFACE } from '@/components/hud';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { cn } from '@/lib/utils';

export interface HudFormPageHeader {
    title: ReactNode;
    aside?: ReactNode;
    back?: { href: string; label: ReactNode };
    menu?: ReactNode;
    /** wide only: sits in the rail column beside the form */
    lead?: ReactNode;
}

export function HudFormPage({
    header,
    width = 'narrow',
    actions,
    side,
    options,
    children,
    className,
}: {
    header: HudFormPageHeader;
    width?: 'narrow' | 'wide';
    actions?: ReactNode;
    side?: ReactNode;
    options?: {
        flat?: boolean;
        sidePreview?: boolean;
        actionsInHead?: boolean;
    };
    children: ReactNode;
    className?: string;
}) {
    const wide = width === 'wide';

    const {
        flat = false,
        sidePreview = true,
        actionsInHead = false,
    } = options ?? {};

    const { title, aside, back, menu, lead } = header;

    return (
        <div
            className={cn(
                HUD_SURFACE,
                'hud-form hud-form-page mx-auto w-full sm:my-4',
                flat
                    ? 'hud-form-flat ornate sm:rounded-xl sm:bg-hud-panel sm:p-6 sm:shadow-[var(--hud-sh)]'
                    : 'ornate sm:rounded-xl sm:bg-hud-panel sm:p-6 sm:shadow-[var(--hud-sh)]',
                wide
                    ? 'hud-form-wide min-h-dvh max-w-[75rem] sm:min-h-0'
                    : 'flex min-h-dvh max-w-3xl flex-col sm:min-h-0',
                className
            )}
        >
            <div className="hud-form-head">
                {back && (
                    <Link
                        href={back.href}
                        className="ds-interactive inline-flex items-center gap-1 px-4 pt-3 text-sm text-hud-muted hover:text-hud-ink sm:px-0 sm:pt-0"
                    >
                        <ChevronLeft className="size-4" aria-hidden />
                        {back.label}
                    </Link>
                )}
                <header className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-0">
                    <h1 className="hud-sc text-2xl text-hud-ink sm:max-w-full sm:shrink-0">
                        {title}
                    </h1>
                    {(aside || menu || (wide && side && sidePreview)) && (
                        <span className="flex items-center gap-2 text-xs text-hud-muted sm:text-sm sm:text-hud-soft">
                            {aside}
                            {wide && side && sidePreview && (
                                <HudFormSide>{side}</HudFormSide>
                            )}
                            {menu}
                        </span>
                    )}
                    {actionsInHead && actions && (
                        <div className="hud-form-actions min-w-0 items-center sm:ml-auto">
                            {actions}
                        </div>
                    )}
                </header>
                {!flat && <div className="orn" aria-hidden />}
            </div>
            <HudPortalClassProvider value={HUD_SURFACE}>
                {wide && lead && <div className="hud-form-lead">{lead}</div>}
                <div className={cn(wide ? 'hud-form-body' : 'contents')}>
                    {children}
                </div>
                {actions && !actionsInHead && (
                    <div
                        className="hud-form-actions"
                        data-float-bar={wide ? 'form' : undefined}
                    >
                        {actions}
                    </div>
                )}
                {wide && side && <HudFormAside>{side}</HudFormAside>}
            </HudPortalClassProvider>
        </div>
    );
}
