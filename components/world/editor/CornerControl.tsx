'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { HudButton } from '@/components/hud';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TOOL_BAR, TOOL_BUTTON } from '@/components/world/nav/ToolButton';
import { cn } from '@/lib/utils';

const SIDES = {
    left: {
        position: 'top-2 left-2 items-start lg:max-w-[calc(100%-1rem)]',
        Collapse: ChevronLeft,
        enter: 'slide-in-from-left-2',
    },
    right: {
        position:
            // beside a docked location page both strips do not fit in one row
            'top-2 lg:max-[104rem]:top-[calc(0.5rem+min(3.25rem,var(--world-location-w,0px)))] right-[calc(var(--world-location-w,0px)+0.5rem)] items-start lg:max-w-[calc(100%-var(--world-location-w,0px)-1rem)]',
        Collapse: ChevronRight,
        enter: 'slide-in-from-right-2',
    },
} as const;

/** Framed tool strip pinned to a map corner; collapses to its current-state icon and a chevron. */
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

    const slot = useHudSlot();

    const toggle = (
        <Tooltip>
            <TooltipTrigger asChild>
                <HudButton
                    type="button"
                    data-slot="corner-toggle"
                    aria-label={open ? labels.hide : labels.show}
                    aria-expanded={open}
                    onClick={() => onOpenChange(!open)}
                    className={TOOL_BUTTON}
                >
                    {open ? (
                        <Collapse className="text-hud-muted" aria-hidden />
                    ) : (
                        <>
                            <Icon aria-hidden />
                            <Collapse
                                className={cn(
                                    'absolute bottom-0.5 size-3.5 rotate-180 text-hud-muted',
                                    side === 'left' ? 'right-0.5' : 'left-0.5'
                                )}
                                strokeWidth={2.5}
                                aria-hidden
                            />
                        </>
                    )}
                </HudButton>
            </TooltipTrigger>
            <TooltipContent side="bottom">
                {open ? labels.hide : labels.show}
            </TooltipContent>
        </Tooltip>
    );

    // a slot places the strip and the layout editor switches it off, so no toggle
    if (slot)
        return (
            <div
                {...rest}
                className={cn(
                    TOOL_BAR,
                    slot.flow === 'col'
                        ? 'hud-tool-col-v flex-col'
                        : 'hud-tool-col-h',
                    'pointer-events-auto flex max-h-full max-w-full flex-wrap'
                )}
            >
                {children}
            </div>
        );

    return (
        <div
            {...rest}
            className={cn(
                TOOL_BAR,
                'hud-tool-col-h pointer-events-auto absolute z-20 flex max-w-[calc(100%-5.5rem)] lg:max-w-[calc(100%-1rem)]',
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
