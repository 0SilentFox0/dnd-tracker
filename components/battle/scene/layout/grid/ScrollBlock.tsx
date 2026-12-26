'use client';

import type { ReactNode } from 'react';

import { useHudSlot } from './hud-slot-context';

import { HudBlock } from '@/components/battle/scene/layout/HudBlock';
import { HUD_FRAME_PANEL } from '@/components/hud';
import type { HudBlockKey } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

/** A framed list that scrolls inside its slot and folds to its name */
export function ScrollBlock({
    block,
    name,
    children,
}: {
    block: HudBlockKey;
    name: string;
    children: ReactNode;
}) {
    const side = useHudSlot()?.side ?? 'left';

    return (
        <HudBlock
            block={block}
            edge={side}
            name={name}
            className="pointer-events-none max-h-full min-h-0 w-full"
        >
            <section
                aria-label={name}
                className={cn(
                    HUD_FRAME_PANEL,
                    'pointer-events-auto max-h-full min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-2'
                )}
            >
                {children}
            </section>
        </HudBlock>
    );
}
