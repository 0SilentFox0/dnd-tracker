'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';

import { BlockPreview } from './BlockPreview';

import { HudButton } from '@/components/hud';
import { usePointerDrag } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { ResolvedHud } from '@/lib/utils/battle/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

const DRAG_PX = 7;

export function StageBlocks({
    placed,
    selected,
    onSelect,
    onDrop,
}: {
    placed: ResolvedHud['placed'];
    selected: HudBlockId | null;
    onSelect(id: HudBlockId): void;
    /** the pointer position in the window */
    onDrop(point: { x: number; y: number }): void;
}) {
    const t = useTranslations('battleInterface.blocks');

    const dragged = useRef(false);

    const move = usePointerDrag<HTMLButtonElement>({
        threshold: DRAG_PX,
        onStart: (e) => {
            dragged.current = false;
            onSelect(e.currentTarget.dataset.block as HudBlockId);
        },
        onEnd: ({ active, current }, _, cancelled) => {
            if (!active || cancelled) return;

            dragged.current = true;
            onDrop(current);
        },
    });

    return Object.entries(placed).map(([key, { px, zone }]) => {
        const id = key as HudBlockId;

        return (
            <div
                key={id}
                data-testid={`stage-${id}`}
                className="absolute"
                style={{ left: px.x, top: px.y, width: px.w, height: px.h }}
            >
                <BlockPreview
                    id={id}
                    zone={zone}
                    size={{ w: px.w, h: px.h }}
                />
                <HudButton
                    data-block={id}
                    aria-label={t(id)}
                    aria-pressed={selected === id}
                    className={cn(
                        'absolute inset-0 cursor-grab touch-none rounded-xl',
                        selected === id && 'ring-4 ring-hud-accent'
                    )}
                    onClick={() => {
                        if (!dragged.current) onSelect(id);
                    }}
                    {...move.handlers}
                />
            </div>
        );
    });
}
