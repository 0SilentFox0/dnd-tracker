'use client';

import type { PaletteGroup } from './palette-groups';
import { PaletteItemButton } from './PaletteItemButton';

import { HUD_FRAME_PANEL } from '@/components/hud';
import { cn } from '@/lib/utils';

export function PaletteFlyout({
    group,
    phone,
    open,
    onPicked,
}: {
    group: PaletteGroup;
    phone: boolean;
    open: boolean;
    onPicked(): void;
}) {
    if (!open && !group.custom) return null;

    return (
        <div
            role="group"
            id={`palette-flyout-${group.id}`}
            data-palette-flyout={group.id}
            aria-label={group.label}
            hidden={!open}
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col z-30',
                phone ? 'hud-tool-col-phone' : 'hud-tool-col-v',
                !open
                    ? 'hidden'
                    : phone
                      ? 'flex basis-full flex-row flex-wrap'
                      : 'absolute top-0 left-[calc(100%+0.375rem)] flex flex-col'
            )}
        >
            {group.items.map((item) => (
                <PaletteItemButton
                    key={item.id}
                    item={item}
                    onPicked={onPicked}
                />
            ))}
            {group.custom}
        </div>
    );
}
