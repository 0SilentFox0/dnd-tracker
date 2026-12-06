'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TOOL_BUTTON } from '@/components/world/nav/ToolButton';
import { cn } from '@/lib/utils';

const SIDES = {
    left: {
        position: 'top-2 left-2 items-start lg:max-w-[calc(100%-1rem)]',
        Collapse: ChevronLeft,
        enter: 'slide-in-from-left-2',
    },
    right: {
        position:
            'top-2 right-[calc(var(--world-location-w,0px)+0.5rem)] items-start lg:max-w-[calc(100%-var(--world-location-w,0px)-1rem)]',
        Collapse: ChevronRight,
        enter: 'slide-in-from-right-2',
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
    const { position, Collapse, enter } = SIDES[side];

    const toggle = (
        <Tooltip>
            <TooltipTrigger asChild>
                <HudButton
                    type="button"
                    data-slot="corner-toggle"
                    aria-label={open ? labels.hide : labels.show}
                    aria-expanded={open}
                    onClick={() => onOpenChange(!open)}
                    className={cn(
                        TOOL_BUTTON,
                        'gap-0.5 p-0 leading-none',
                        !open && 'w-auto px-2'
                    )}
                >
                    {open ? null : <Icon className="block size-5" aria-hidden />}
                    <Collapse
                        className={cn(
                            'block shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none',
                            open ? 'size-6' : 'size-5 rotate-180 text-hud-muted'
                        )}
                        strokeWidth={2.25}
                        aria-hidden
                    />
                </HudButton>
            </TooltipTrigger>
            <TooltipContent side="bottom">
                {open ? labels.hide : labels.show}
            </TooltipContent>
        </Tooltip>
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
            {open ? (
                <div
                    className={cn(
                        'min-w-0 animate-in fade-in-0 duration-200 ease-out motion-reduce:animate-none',
                        enter
                    )}
                >
                    {children}
                </div>
            ) : null}
            {side === 'right' ? toggle : null}
        </div>
    );
}
