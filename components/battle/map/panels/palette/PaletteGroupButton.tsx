'use client';

import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';

import type { PaletteGroup } from './palette-groups';

import { HudIconButton } from '@/components/hud';
import { cn } from '@/lib/utils';

export function PaletteGroupButton({
    group,
    activeIcon,
    expanded,
    phone,
    onClick,
}: {
    group: PaletteGroup;
    activeIcon?: LucideIcon;
    expanded: boolean;
    phone: boolean;
    onClick(): void;
}) {
    const Icon = activeIcon ?? group.icon;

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
                'relative rounded-lg border pointer-coarse:min-h-8 pointer-coarse:min-w-8',
                group.active
                    ? 'border-hud-accent bg-hud-accent text-hud-accent-ink'
                    : cn(
                          'border-transparent text-[var(--ink)]',
                          expanded
                              ? 'bg-white/15'
                              : 'bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)]'
                      )
            )}
        >
            <Icon aria-hidden className="size-4" />
            <Marker
                aria-hidden
                className="absolute right-0 bottom-0 size-2.5 opacity-60"
            />
        </HudIconButton>
    );
}
