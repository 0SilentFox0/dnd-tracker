'use client';

import type { PaletteGroup } from './palette-groups';
import { PaletteItemButton } from './PaletteItemButton';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_FRAME_PANEL } from '@/components/hud';
import { cn } from '@/lib/utils';

// towards the middle of the screen
const FLYOUT_AT = {
    left: 'top-0 left-[calc(100%+0.375rem)]',
    right: 'top-0 right-[calc(100%+0.375rem)]',
    top: 'top-[calc(100%+0.375rem)] left-0',
    bottom: 'bottom-[calc(100%+0.375rem)] left-0',
};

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
    const slot = useHudSlot();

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
                      : cn(
                            'absolute flex flex-col',
                            FLYOUT_AT[slot?.side ?? 'left']
                        )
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
