'use client';

import type { ReactNode } from 'react';

import { HudButton } from '../HudButton';
import type { PaletteIcon } from '../icons/battle/palette';

import './hud-tool.css';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const TOOLTIP_DELAY_MS = 280;

export interface HudToolTileProps {
    label: { name: string; hint?: string; hotkey?: string };
    icon: PaletteIcon;
    onClick(): void;
    state?: {
        active?: boolean;
        disabled?: boolean;
        disabledHint?: string;
        danger?: boolean;
    };
    variant?: 'full' | 'stacked' | 'compact' | 'compact-key';
    badge?: number;
    'data-tour'?: string;
}

export function HudToolTile({
    label,
    icon: Icon,
    onClick,
    state,
    variant = 'full',
    badge,
    'data-tour': dataTour,
    // Radix asChild triggers (e.g. PopoverTrigger) pass ref/aria/data-state through here
    ...trigger
}: HudToolTileProps) {
    const { name, hotkey } = label;

    const compact = variant === 'compact' || variant === 'compact-key';

    const stacked = variant === 'stacked';

    const { active, disabled, disabledHint, danger } = state ?? {};

    const button: ReactNode = (
        <HudButton
            {...trigger}
            onClick={onClick}
            disabled={disabled}
            aria-pressed={active}
            aria-label={compact ? name : undefined}
            data-tour={dataTour}
            data-danger={danger && !active ? '' : undefined}
            className={cn(
                compact
                    ? 'hud-tool-cell pointer-coarse:min-h-0'
                    : stacked
                      ? 'hud-tile flex min-h-12 min-w-20 flex-col py-1.5 items-center justify-center gap-1 px-3 text-xs'
                      : 'hud-tile flex min-h-12 min-w-[calc(50%-0.25rem)] flex-1 items-center justify-center gap-2.5 px-3 text-base',
                active
                    ? 'hud-frame-lit'
                    : !compact &&
                          'bg-[color-mix(in_srgb,var(--palette-panel-2)_58%,transparent)] text-hud-ink',
                danger && !active && 'text-hud-danger hover:bg-hud-danger/15'
            )}
        >
            <Icon
                aria-hidden
                className={cn(
                    !compact && (stacked ? 'size-5 shrink-0' : 'size-6 shrink-0'),
                    !compact && !active && 'text-hud-accent'
                )}
            />
            {!compact && <span className="min-w-0 truncate">{name}</span>}
            {variant === 'compact-key' && hotkey && (
                <span
                    aria-hidden
                    className="pointer-events-none absolute right-1 bottom-0.5 text-xs leading-none text-hud-muted tabular-nums"
                >
                    {hotkey}
                </span>
            )}
            {!!badge && (
                <span className="rounded-sm bg-hud-accent px-1.5 text-xs font-bold text-hud-accent-ink">
                    {badge}
                </span>
            )}
        </HudButton>
    );

    const hint = disabled && disabledHint ? disabledHint : label.hint;

    return (
        <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
            <Tooltip>
                <TooltipTrigger asChild>
                    {disabled ? (
                        <span className="inline-flex" tabIndex={0}>
                            {button}
                        </span>
                    ) : (
                        button
                    )}
                </TooltipTrigger>
                <TooltipContent>
                    {compact && hint ? `${name} — ${hint}` : (hint ?? name)}
                    {hotkey && (
                        <kbd className="ml-2 rounded-sm border border-white/25 px-1.5 text-xs">
                            {hotkey}
                        </kbd>
                    )}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
