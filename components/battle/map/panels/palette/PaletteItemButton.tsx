'use client';

import type { PaletteItem } from './palette-groups';

import { ToolTile } from '@/components/battle/dm/tools/ToolTile';
import { HudIconButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';

export function PaletteItemButton({
    item,
    onPicked,
}: {
    item: PaletteItem;
    onPicked?: () => void;
}) {
    const select = () => {
        item.onSelect();
        onPicked?.();
    };

    if (!item.label)
        return (
            <ToolTile
                tool={item.id as DmToolId}
                icon={item.icon}
                compact
                active={item.active}
                disabled={item.disabled}
                disabledHint={item.disabledHint}
                onClick={select}
            />
        );

    return (
        <HudIconButton
            aria-label={item.label}
            title={item.label}
            aria-pressed={item.active}
            onClick={select}
            className={cn(
                'rounded-lg border pointer-coarse:min-h-8 pointer-coarse:min-w-8',
                item.active
                    ? 'border-hud-accent bg-hud-accent text-hud-accent-ink'
                    : 'border-transparent bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] text-[var(--ink)]'
            )}
        >
            <item.icon aria-hidden className="size-4" />
        </HudIconButton>
    );
}
