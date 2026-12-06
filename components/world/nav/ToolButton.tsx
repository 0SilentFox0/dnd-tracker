'use client';

import { type MouseEvent, type ReactNode, useRef, useState } from 'react';
import { type LucideIcon, Pin } from 'lucide-react';

import { HudButton } from '@/components/hud';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export const TOOL_BUTTON =
    'relative inline-flex size-10 pointer-coarse:min-h-11 pointer-coarse:min-w-11 shrink-0 items-center justify-center rounded-lg border border-transparent bg-hud-field text-hud-ink transition-colors hover:bg-hud-raised';

const ACTIVE =
    'border-hud-accent bg-hud-accent text-hud-accent-ink hover:bg-hud-accent';

export const TOOL_SEPARATOR = (
    <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-hud-line" />
);

/** Icon button for the corner pills: name, optional hotkey and one-line tip in the tooltip. */
export function ToolButton({
    label,
    Icon,
    hint,
    state,
    tour,
    onClick,
    onDoubleClick,
}: {
    label: string;
    Icon: LucideIcon;
    hint?: { hotkey?: string; tip?: string };
    state?: { active?: boolean; pinned?: boolean; disabled?: boolean };
    tour?: string;
    onClick(e: MouseEvent): void;
    onDoubleClick?(): void;
}) {
    const { active, pinned, disabled } = state ?? {};

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <HudButton
                    type="button"
                    aria-label={label}
                    aria-pressed={active}
                    disabled={disabled}
                    data-pinned={pinned || undefined}
                    data-tour={tour}
                    onClick={onClick}
                    onDoubleClick={onDoubleClick}
                    className={cn(TOOL_BUTTON, active && ACTIVE)}
                >
                    <Icon className="size-4" aria-hidden />
                    {pinned ? (
                        <Pin
                            className="absolute -top-0.5 -right-0.5 size-3"
                            aria-hidden
                        />
                    ) : null}
                </HudButton>
            </TooltipTrigger>
            <TooltipContent side="bottom">
                {label}
                {hint?.hotkey ? (
                    <kbd className="ml-2 rounded-sm border border-white/30 px-1 font-mono">
                        {hint.hotkey}
                    </kbd>
                ) : null}
                {hint?.tip ? (
                    <span className="block text-xs">{hint.tip}</span>
                ) : null}
            </TooltipContent>
        </Tooltip>
    );
}

/** ToolButton that opens a popover under it; the button itself toggles it. */
export function ToolPopover({
    label,
    Icon,
    active,
    hint,
    children,
}: {
    label: string;
    Icon: LucideIcon;
    active?: boolean;
    hint?: { hotkey?: string; tip?: string };
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    const anchor = useRef<HTMLSpanElement>(null);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <span ref={anchor} className="inline-flex">
                    <ToolButton
                        label={label}
                        Icon={Icon}
                        hint={hint}
                        state={{ active: active || open }}
                        onClick={() => setOpen((o) => !o)}
                    />
                </span>
            </PopoverAnchor>
            <PopoverContent
                className="w-72 max-w-[calc(100vw-2rem)] space-y-1"
                onPointerDownOutside={(e) => {
                    if (anchor.current?.contains(e.target as Node))
                        e.preventDefault();
                }}
            >
                {children}
            </PopoverContent>
        </Popover>
    );
}
