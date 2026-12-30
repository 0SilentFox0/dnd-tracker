'use client';

import { useState } from 'react';
import { LayoutPanelLeft } from 'lucide-react';

import {
    HUD_FRAME_PANEL,
    HUD_TOP_TILE,
    HudButton,
    HudIconButton,
} from '@/components/hud';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export function FoldedPanels<Id extends string>({
    ids,
    open,
    onPick,
    nameOf,
    label,
}: {
    ids: readonly Id[];
    open: Id | null;
    onPick: (id: Id | null) => void;
    nameOf: (id: Id) => string;
    label: string;
}) {
    const [menu, setMenu] = useState(false);

    return (
        <Popover open={menu} onOpenChange={setMenu}>
            <PopoverTrigger asChild>
                <HudIconButton
                    size="md"
                    data-hud-panels=""
                    aria-label={label}
                    title={label}
                    className={cn(HUD_TOP_TILE, 'pointer-events-auto shrink-0')}
                >
                    <LayoutPanelLeft className="size-6" aria-hidden />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className={cn(HUD_FRAME_PANEL, 'flex w-56 flex-col gap-1 p-2')}
            >
                {ids.map((id) => (
                    <HudButton
                        key={id}
                        aria-pressed={open === id}
                        onClick={() => {
                            setMenu(false);
                            onPick(open === id ? null : id);
                        }}
                        className="flex min-h-10 w-full items-center rounded-sm px-2 text-base text-hud-text hover:bg-hud-accent/15 aria-pressed:text-hud-accent-fg"
                    >
                        {nameOf(id)}
                    </HudButton>
                ))}
            </PopoverContent>
        </Popover>
    );
}
