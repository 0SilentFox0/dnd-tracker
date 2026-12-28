'use client';

import { createContext, type ReactNode, useContext, useRef } from 'react';
import { Drawer } from 'vaul';

import '@/components/hud/hud.css';
import { HUD_SURFACE } from '@/components/hud/surface';
import { containSubmit } from '@/components/ui/contain-submit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { useIsMobile } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

const SIZE_CLASS = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-lg',
    lg: 'sm:max-w-2xl',
} as const;

const InsideSheet = createContext(false);

// above CommandOverlay
const RAISED = 'z-[120]';

const raisedContainer = () =>
    (document.fullscreenElement as HTMLElement | null) ?? undefined;

const HUD_TITLE = 'hud-sc font-normal text-hud-ink';

const LAYOUT_TOKEN =
    /^(sm:|md:|lg:|fixed$|absolute$|inset-|top-|bottom-|left-|right-|-?translate-|w-|max-w-|max-h-|min-h-|overflow-)/;

// callers style the desktop modal; the sheet keeps only colours/borders
const sheetClasses = (className?: string) =>
    className
        ?.split(/\s+/)
        .filter((t) => t && !LAYOUT_TOKEN.test(t))
        .join(' ');

// plain max-w-* must beat the sm:max-w-* size class at ≥640px
const desktopClasses = (className?: string) =>
    className
        ?.split(/\s+/)
        .map((t) => (/^max-w-/.test(t) ? `sm:${t}` : t))
        .join(' ');

const describedBy = (description: ReactNode) =>
    description ? {} : { 'aria-describedby': undefined };

export interface ResponsiveDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    description?: ReactNode;
    footer?: ReactNode;
    size?: keyof typeof SIZE_CLASS;
    dismissible?: boolean;
    className?: string;
    hud?: boolean;
    autoFocusSheet?: boolean;
    /** opened from inside the search window */
    raised?: boolean;
    role?: 'dialog' | 'alertdialog';
    children?: ReactNode;
}

function useSheetOpenChange(
    onOpenChange: (open: boolean) => void,
    dismissible: boolean
) {
    const sheet = useRef<HTMLDivElement>(null);

    const handleOpenChange = (next: boolean) => {
        if (!next && !dismissible) return;

        onOpenChange(next);

        if (next) return;

        // vaul leaves a dragged sheet where the finger let go when the caller keeps it open (a leave question)
        requestAnimationFrame(() => {
            const el = sheet.current;

            if (el?.dataset.state === 'open') el.style.transform = '';
        });
    };

    return { sheet, handleOpenChange };
}

/** Focus goes back to whatever had it when the dialog opened */
function useOpenerFocus() {
    const opener = useRef<HTMLElement | null>(null);

    const rememberOpener = () => {
        opener.current =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
    };

    const restoreOpener = (e: Event) => {
        const el = opener.current;

        opener.current = null;

        if (el?.isConnected) {
            e.preventDefault();
            el.focus();
        }
    };

    return { rememberOpener, restoreOpener };
}

export function ResponsiveDialog({
    open,
    onOpenChange,
    title,
    description,
    footer,
    size = 'md',
    dismissible = true,
    className,
    hud = false,
    autoFocusSheet = false,
    raised = false,
    role = 'dialog',
    children,
}: ResponsiveDialogProps) {
    const isMobile = useIsMobile();

    const nested = useContext(InsideSheet);

    const hudClass = hud ? `${HUD_SURFACE} hud-form` : undefined;

    const hudPortal = hud || !!className?.split(/\s+/).includes(HUD_SURFACE);

    const portalContainer = raised && open ? raisedContainer() : undefined;

    const body = (
        <HudPortalClassProvider value={hudPortal ? HUD_SURFACE : null}>
            {children}
        </HudPortalClassProvider>
    );

    const { rememberOpener, restoreOpener } = useOpenerFocus();

    const { sheet, handleOpenChange } = useSheetOpenChange(
        onOpenChange,
        dismissible
    );

    if (isMobile) {
        const Root = nested ? Drawer.NestedRoot : Drawer.Root;

        return (
            <Root
                open={open}
                onOpenChange={handleOpenChange}
                dismissible={dismissible}
                autoFocus={autoFocusSheet}
            >
                <Drawer.Portal container={portalContainer}>
                    {/* the closing overlay and sheet stay mounted for the exit animation; let taps through to the page */}
                    <Drawer.Overlay
                        className={cn(
                            'fixed inset-0 z-50 bg-[rgba(6,5,7,.72)] backdrop-blur-[2px] data-[state=closed]:pointer-events-none!',
                            raised && RAISED
                        )}
                    />
                    <Drawer.Content
                        ref={sheet}
                        data-slot="sheet"
                        role={role}
                        onSubmit={containSubmit}
                        onOpenAutoFocus={rememberOpener}
                        onCloseAutoFocus={restoreOpener}
                        {...describedBy(description)}
                        className={cn(
                            'fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-xl border-t border-hud-line bg-hud-panel shadow-[0_30px_80px_-24px_rgba(0,0,0,.9)] outline-none data-[state=closed]:pointer-events-none!',
                            hudClass,
                            sheetClasses(className),
                            raised && RAISED
                        )}
                    >
                        <div
                            data-slot="sheet-handle"
                            aria-hidden
                            className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-hud-line"
                        />
                        <div className="space-y-1 px-4 pt-3 pb-2">
                            <Drawer.Title
                                className={cn(
                                    'hud-sc text-2xl leading-tight font-normal text-hud-ink',
                                    hud && HUD_TITLE
                                )}
                            >
                                {title}
                            </Drawer.Title>
                            {description ? (
                                <Drawer.Description className="text-sm text-hud-muted">
                                    {description}
                                </Drawer.Description>
                            ) : null}
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                            <InsideSheet.Provider value={true}>
                                {body}
                            </InsideSheet.Provider>
                        </div>
                        {footer ? (
                            <div
                                data-slot="sheet-footer"
                                className={cn(
                                    'flex gap-2 border-t border-hud-line bg-hud-panel px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>*]:flex-1',
                                    hud && 'border-hud-rule bg-hud-page/95'
                                )}
                            >
                                {footer}
                            </div>
                        ) : null}
                    </Drawer.Content>
                </Drawer.Portal>
            </Root>
        );
    }

    const block = (e: Event) => {
        if (!dismissible) e.preventDefault();
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                role={role}
                onOpenAutoFocus={rememberOpener}
                onCloseAutoFocus={restoreOpener}
                {...describedBy(description)}
                className={cn(
                    'flex flex-col overflow-hidden',
                    SIZE_CLASS[size],
                    hudClass,
                    desktopClasses(className),
                    raised && RAISED
                )}
                overlayClassName={raised ? RAISED : undefined}
                container={portalContainer}
                showCloseButton={dismissible}
                onEscapeKeyDown={block}
                onInteractOutside={block}
            >
                <DialogHeader>
                    <DialogTitle className={cn(hud && HUD_TITLE)}>
                        {title}
                    </DialogTitle>
                    {description ? (
                        <DialogDescription>{description}</DialogDescription>
                    ) : null}
                </DialogHeader>
                <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
                    {body}
                </div>
                {footer ? (
                    <DialogFooter className={cn(hud && 'border-hud-rule')}>
                        {footer}
                    </DialogFooter>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
