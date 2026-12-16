'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { DM_TOOLS, type DmToolId } from '@/lib/utils/battle/dm-tools';

const TOOLTIP_DELAY_MS = 280;

interface ToolTileProps {
    tool: DmToolId;
    icon: PaletteIcon;
    onClick(): void;
    active?: boolean;
    disabled?: boolean;
    disabledHint?: string;
    hint?: string;
    danger?: boolean;
    compact?: boolean;
    badge?: number;
    'data-tour'?: string;
}

export function ToolTile({
    tool,
    icon: Icon,
    onClick,
    active,
    disabled,
    disabledHint,
    hint: hintOverride,
    danger,
    compact,
    badge,
    'data-tour': dataTour,
}: ToolTileProps) {
    const t = useTranslations('battleDm.tools');

    const name = t(`${tool}.name`);

    const hotkey = DM_TOOLS.find((def) => def.id === tool)?.hotkey;

    const button: ReactNode = (
        <HudButton
            onClick={onClick}
            disabled={disabled}
            aria-pressed={active}
            aria-label={compact ? name : undefined}
            data-tour={dataTour}
            className={cn(
                compact
                    ? 'hud-tool-cell pointer-coarse:min-h-0'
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
                    !compact && 'size-6 shrink-0',
                    !compact && !active && 'text-hud-accent'
                )}
            />
            {!compact && <span className="min-w-0 truncate">{name}</span>}
            {!!badge && (
                <span className="rounded-sm bg-hud-accent px-1.5 text-xs font-bold text-hud-accent-ink">
                    {badge}
                </span>
            )}
        </HudButton>
    );

    const hint =
        disabled && disabledHint
            ? disabledHint
            : (hintOverride ?? t(`${tool}.hint`));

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
                    {compact ? `${name} — ${hint}` : hint}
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
