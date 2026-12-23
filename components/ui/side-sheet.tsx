'use client';

import { type ReactNode, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';

import { useHudPortalClass } from '@/components/ui/portal-class';
import { cn } from '@/lib/utils';

export function SideSheet({
    open,
    onOpenChange,
    title,
    onInteractOutside,
    keepMounted,
    closeLabel,
    className,
    side = 'right',
    container,
    workbench,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    onInteractOutside?: (e: Event) => void;
    keepMounted?: boolean;
    closeLabel?: string;
    className?: string;
    side?: 'left' | 'right';
    container?: HTMLElement | null;
    /** A side panel to work next to: single-key shortcuts stay alive while it is open */
    workbench?: boolean;
    children?: ReactNode;
}) {
    const hudClass = useHudPortalClass();

    const contentRef = useRef<HTMLDivElement>(null);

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
                    forceMount={keepMounted || undefined}
                    aria-describedby={undefined}
                    onInteractOutside={onInteractOutside}
                    onOpenAutoFocus={(e) => {
                        e.preventDefault();
                        contentRef.current?.focus();
                    }}
                    className={cn(
                        'fixed inset-y-0 z-40 flex flex-col border-hud-line bg-hud-panel outline-none',
                        side === 'left'
                            ? 'left-0 border-r shadow-[12px_0_40px_rgba(0,0,0,.6)]'
                            : 'right-0 border-l shadow-[-12px_0_40px_rgba(0,0,0,.6)]',
                        keepMounted && 'data-[state=closed]:hidden',
                        hudClass,
                        className
                    )}
                >
                    <div className="flex shrink-0 items-center border-b border-hud-line">
                        <DialogPrimitive.Title className="hud-sc h-12 min-w-0 flex-1 truncate px-4 text-xl leading-[48px] font-normal text-hud-ink">
                            {title}
                        </DialogPrimitive.Title>
                        {closeLabel ? (
                            <DialogPrimitive.Close
                                aria-label={closeLabel}
                                className="ds-interactive mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-hud-muted hover:text-hud-ink"
                            >
                                <XIcon className="size-4" aria-hidden />
                            </DialogPrimitive.Close>
                        ) : null}
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        {children}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
