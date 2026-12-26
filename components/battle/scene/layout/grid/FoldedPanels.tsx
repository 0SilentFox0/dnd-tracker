'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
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
import type { HudBlockId } from '@/types/battle/interface';

export function FoldedPanels({
    ids,
    open,
    onPick,
}: {
    ids: readonly HudBlockId[];
    open: HudBlockId | null;
    onPick: (id: HudBlockId | null) => void;
}) {
    const t = useTranslations('battleInterface');

    const [menu, setMenu] = useState(false);

    return (
        <Popover open={menu} onOpenChange={setMenu}>
            <PopoverTrigger asChild>
                <HudIconButton
                    size="md"
                    data-hud-panels=""
                    aria-label={t('panels.button')}
                    title={t('panels.button')}
                    className={cn(HUD_TOP_TILE, 'pointer-events-auto')}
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
                        {t(`blocks.${id}`)}
                    </HudButton>
                ))}
            </PopoverContent>
        </Popover>
    );
}
