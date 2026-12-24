'use client';

import { type CSSProperties, type ReactNode, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';

import { containSubmit } from '@/components/ui/contain-submit';
import { useHudPortalClass } from '@/components/ui/portal-class';
import { cn } from '@/lib/utils';

export type SheetSide = 'left' | 'right' | 'top' | 'bottom';

const SIDE_CLASS: Record<SheetSide, string> = {
    left: 'inset-y-0 left-0 border-r shadow-[12px_0_40px_rgba(0,0,0,.6)]',
    right: 'inset-y-0 right-0 border-l shadow-[-12px_0_40px_rgba(0,0,0,.6)]',
    top: 'inset-x-0 top-0 border-b shadow-[0_12px_40px_rgba(0,0,0,.6)]',
    bottom: 'inset-x-0 bottom-0 border-t shadow-[0_-12px_40px_rgba(0,0,0,.6)]',
};

function SheetHeader({
    title,
    closeLabel,
}: {
    title: ReactNode;
    closeLabel?: string;
}) {
    return (
        <div className="flex shrink-0 items-center border-b border-hud-line">
            <DialogPrimitive.Title className="hud-sc min-h-12 min-w-0 flex-1 px-4 py-2.5 text-xl leading-7 font-normal text-hud-ink">
                <span className="line-clamp-3 break-words">{title}</span>
            </DialogPrimitive.Title>
            {closeLabel ? (
                <DialogPrimitive.Close
                    aria-label={closeLabel}
                    className="ds-interactive mr-2 inline-flex size-9 shrink-0 pointer-coarse:size-11 items-center justify-center rounded-lg text-hud-muted hover:text-hud-ink"
                >
                    <XIcon className="size-4" aria-hidden />
                </DialogPrimitive.Close>
            ) : null}
        </div>
    );
}

export function SideSheet({
    open,
    onOpenChange,
    title,
    onInteractOutside,
    onEscapeKeyDown,
    keepMounted,
    closeLabel,
    className,
    style,
    side = 'right',
    container,
    workbench,
    returnFocus,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    onInteractOutside?: (e: Event) => void;
    onEscapeKeyDown?: (e: KeyboardEvent) => void;
    keepMounted?: boolean;
    closeLabel?: string;
    className?: string;
    style?: CSSProperties;
    side?: SheetSide;
    container?: HTMLElement | null;
    /** A side panel to work next to: single-key shortcuts stay alive while it is open */
    workbench?: boolean;
    /** Opt-in: what to focus once closed, given what had focus when it opened */
    returnFocus?: (opener: HTMLElement | null) => HTMLElement | null;
    children?: ReactNode;
}) {
    const hudClass = useHudPortalClass();

    const contentRef = useRef<HTMLDivElement>(null);

    const openerRef = useRef<HTMLElement | null>(null);

    const [everOpened, setEverOpened] = useState(open);

    if (open && !everOpened) setEverOpened(true);

    const parked = keepMounted && !open && !everOpened;

    return (
        <DialogPrimitive.Root
            open={open}
            onOpenChange={onOpenChange}
            modal={false}
        >
            <DialogPrimitive.Portal
                forceMount={keepMounted || undefined}
                container={container ?? undefined}
            >
                <DialogPrimitive.Content
                    ref={contentRef}
                    data-slot="side-sheet"
                    data-workbench={workbench ? '' : undefined}
                    data-side={side}
                    style={style}
                    forceMount={keepMounted || undefined}
                    aria-describedby={undefined}
                    onSubmit={containSubmit}
                    onInteractOutside={onInteractOutside}
                    onEscapeKeyDown={onEscapeKeyDown}
                    onOpenAutoFocus={(e) => {
                        e.preventDefault();

                        const active = document.activeElement;

                        if (!contentRef.current?.contains(active))
                            openerRef.current =
                                active instanceof HTMLElement &&
                                active !== document.body
                                    ? active
                                    : null;

                        contentRef.current?.focus();
                    }}
                    onCloseAutoFocus={(e) => {
                        const active = document.activeElement;

                        // focus taken elsewhere (outside click, next sheet) stays there
                        if (!returnFocus || (active && active !== document.body))
                            return;

                        e.preventDefault();
                        returnFocus(openerRef.current)?.focus({
                            preventScroll: true,
                        });
                    }}
                    className={cn(
                        'fixed z-40 flex flex-col border-hud-line bg-hud-panel outline-none',
                        SIDE_CLASS[side],
                        parked && 'invisible',
                        hudClass,
                        className
                    )}
                >
                    <SheetHeader title={title} closeLabel={closeLabel} />
                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        {children}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
