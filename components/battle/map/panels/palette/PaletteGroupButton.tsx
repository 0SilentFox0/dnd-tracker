'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';

import type { PaletteGroup } from './palette-groups';

import { HudIconButton } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { cn } from '@/lib/utils';

export function PaletteGroupButton({
    group,
    activeIcon,
    expanded,
    phone,
    onClick,
}: {
    group: PaletteGroup;
    activeIcon?: PaletteIcon;
    expanded: boolean;
    phone: boolean;
    onClick(): void;
}) {
    const Icon: PaletteIcon = activeIcon ?? group.icon;

    const Marker = phone ? ChevronDown : ChevronRight;

    return (
        <HudIconButton
            aria-label={group.label}
            title={group.label}
            aria-haspopup="true"
            aria-expanded={expanded}
            aria-controls={expanded ? `palette-flyout-${group.id}` : undefined}
            data-palette-group={group.id}
            onClick={onClick}
            className={cn(
                'hud-tool-cell pointer-coarse:min-h-0',
                group.active && 'hud-frame-lit',
                expanded &&
                    !group.active &&
                    'bg-[color-mix(in_srgb,var(--hud-accent)_16%,transparent)]'
            )}
        >
            <Icon aria-hidden />
            <Marker
                aria-hidden
                className="absolute right-1 bottom-1 size-2.5 opacity-60"
            />
        </HudIconButton>
    );
}
