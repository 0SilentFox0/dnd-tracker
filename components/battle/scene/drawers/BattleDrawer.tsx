'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HUD_FRAME_PANEL, HUD_SURFACE, HudIconButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { SceneDrawerKey } from '@/lib/hooks/battle';
import {
    DESKTOP_QUERY,
    useEscape,
    useMediaQuery,
    usePresence,
} from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

export function BattleDrawer({
    drawer,
    open,
    onOpenChange,
    title,
    keepMounted = false,
    children,
}: {
    drawer: SceneDrawerKey | 'dm';
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    keepMounted?: boolean;
    children: ReactNode;
}) {
    const desktop = useMediaQuery(DESKTOP_QUERY);

    if (!desktop)
        return (
            <ResponsiveDialog
                open={open}
                onOpenChange={onOpenChange}
                title={title}
                className={cn(
                    HUD_SURFACE,
                    'h-[92dvh] border-white/25 bg-hud-surface'
                )}
            >
                {children}
            </ResponsiveDialog>
        );

    return (
        <SideSheet
            drawer={drawer}
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            keepMounted={keepMounted}
        >
            {children}
        </SideSheet>
    );
}

function SideSheet({
    drawer,
    open,
    onOpenChange,
    title,
    keepMounted,
    children,
}: {
    drawer: SceneDrawerKey | 'dm';
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    keepMounted: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('battle.drawers');

    useEscape(open, () => onOpenChange(false));

    const { present, state } = usePresence(open);

    if (!present && !keepMounted) return null;

    return (
        <section
            data-slot="side-sheet"
            data-side="right"
            data-state={state}
            data-drawer={drawer}
            aria-label={typeof title === 'string' ? title : undefined}
            inert={!open}
            className={cn(
                HUD_FRAME_PANEL,
                'absolute top-[var(--hud-sheet-top,3.5rem)] right-3 bottom-[var(--hud-sheet-bottom,0.75rem)] z-40 flex w-[min(340px,calc(100%-1.5rem))] flex-col p-[11px]',
                !present && 'invisible'
            )}
        >
            <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-hud-rule pr-1 pl-3">
                <h2 className="hud-sc text-base font-bold tracking-[.1em] text-hud-ink">
                    {title}
                </h2>
                <HudIconButton
                    type="button"
                    aria-label={t('close')}
                    title={t('close')}
                    onClick={() => onOpenChange(false)}
                    size="md"
                    className="text-[var(--ink)] hover:bg-white/10"
                >
                    <X className="size-4" />
                </HudIconButton>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
        </section>
    );
}
