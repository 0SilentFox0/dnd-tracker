'use client';

import { type ComponentProps, type ReactNode, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

import {
    Dialog,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface Opener {
    element: HTMLElement;
    /** A refocused contenteditable would otherwise put the caret at its start */
    range: Range | null;
}

function currentOpener(): Opener | null {
    const element = document.activeElement;

    if (!(element instanceof HTMLElement) || element === document.body)
        return null;

    const selection = window.getSelection();

    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;

    return {
        element,
        range:
            range && element.contains(range.commonAncestorContainer)
                ? range.cloneRange()
                : null,
    };
}

function useReturnFocus() {
    const opener = useRef<Opener | null>(null);

    return {
        remember: () => {
            opener.current = currentOpener();
        },
        restore: (e: Event) => {
            const saved = opener.current;

            opener.current = null;

            if (!saved?.element.isConnected) return;

            e.preventDefault();
            saved.element.focus({ preventScroll: true });

            if (!saved.range) return;

            const selection = window.getSelection();

            selection?.removeAllRanges();
            selection?.addRange(saved.range);
        },
    };
}

/** A window above every other layer (the highest in the app is 100); Esc is left to the caller. */
export function CommandOverlay({
    open,
    onClose,
    title,
    className,
    children,
    ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, 'title'> & {
    open: boolean;
    onClose: () => void;
    title: ReactNode;
}) {
    const focus = useReturnFocus();

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogPortal
                container={document.fullscreenElement ?? undefined}
            >
                <DialogOverlay className="z-[110]" />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onOpenAutoFocus={focus.remember}
                    onCloseAutoFocus={focus.restore}
                    onEscapeKeyDown={(e) => e.preventDefault()}
                    className={cn(
                        'fixed inset-0 z-[110] flex flex-col overflow-hidden bg-hud-panel shadow-[var(--hud-sh)] outline-none sm:inset-auto sm:top-[14dvh] sm:left-1/2 sm:max-h-[72dvh] sm:w-[calc(100%-2rem)] sm:max-w-xl sm:-translate-x-1/2 sm:rounded-xl',
                        className
                    )}
                    {...props}
                >
                    <DialogTitle className="sr-only">{title}</DialogTitle>
                    {children}
                </DialogPrimitive.Content>
            </DialogPortal>
        </Dialog>
    );
}
