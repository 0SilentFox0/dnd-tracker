'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { cn } from '@/lib/utils';

const SIDES = {
    left: {
        position: 'top-2 left-2 items-start lg:max-w-[calc(100%-1rem)]',
        Collapse: ChevronLeft,
        Expand: ChevronRight,
    },
    right: {
        position:
            'top-2 right-[calc(var(--world-location-w,0px)+0.5rem)] items-start lg:max-w-[calc(100%-var(--world-location-w,0px)-1rem)]',
        Collapse: ChevronRight,
        Expand: ChevronLeft,
    },
} as const;

/** Compact glass pill pinned to a map corner; collapses to its current-state icon and a chevron. */
export function CornerControl({
    side,
    open,
    onOpenChange,
    icon: Icon,
    labels,
    children,
    ...rest
}: {
    side: keyof typeof SIDES;
    open: boolean;
    onOpenChange(open: boolean): void;
    icon: LucideIcon;
    labels: { show: string; hide: string };
    children: ReactNode;
    'data-slot'?: string;
}) {
    const { position, Collapse, Expand } = SIDES[side];

    const toggle = (
        <HudIconButton
            size="md"
            aria-label={open ? labels.hide : labels.show}
            aria-expanded={open}
            onClick={() => onOpenChange(!open)}
            className={cn(
                'inline-flex h-10 min-w-0 shrink-0 items-center justify-center p-0 leading-none text-hud-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11',
                open ? 'w-10' : 'w-auto gap-0.5 px-2'
            )}
        >
            {open ? (
                <Collapse className="block size-6" strokeWidth={2.25} aria-hidden />
            ) : (
                <>
                    <Icon className="block size-5" aria-hidden />
                    <Expand className="block size-5 text-hud-muted" strokeWidth={2.25} aria-hidden />
                </>
            )}
        </HudIconButton>
    );

    return (
        <div
            {...rest}
            className={cn(
                'world-glass pointer-events-auto absolute z-20 flex max-w-[calc(100%-5.5rem)] gap-1 rounded-xl p-0.5 lg:max-w-[calc(100%-1rem)]',
                position,
                open && 'flex-wrap'
            )}
        >
            {side === 'left' ? toggle : null}
            {open ? children : null}
            {side === 'right' ? toggle : null}
        </div>
    );
}
