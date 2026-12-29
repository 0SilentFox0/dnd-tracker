'use client';

import { type ReactNode, useRef } from 'react';

import { HudButton } from '@/components/hud';
import { usePointerDrag } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type {
    HudPlacedBlock,
    HudSize,
    HudZone,
    ResolvedHudOf,
} from '@/lib/utils/common/hud-layout';

const DRAG_PX = 7;

/** The block as its screen draws it, inside a slot of the same pixels */
export type BlockPreviewOf<Id extends string> = (
    id: Id,
    zone: HudZone,
    size: HudSize,
    look: Pick<HudPlacedBlock, 'pad' | 'style' | 'bare'>
) => ReactNode;

export function StageBlocks<Id extends string>({
    placed,
    selected,
    onSelect,
    onDrop,
    onDragging,
    nameOf,
    preview,
    scale,
    bare = false,
}: {
    placed: ResolvedHudOf<Id>['placed'];
    selected: Id | null;
    onSelect(id: Id): void;
    /** the pointer position in the window */
    onDrop(point: { x: number; y: number }): void;
    onDragging(on: boolean): void;
    /** what the stage is scaled by: the outline keeps its width in the window */
    scale: number;
    nameOf(id: Id): string;
    preview: BlockPreviewOf<Id>;
    /** the blocks alone, as in the game */
    bare?: boolean;
}) {
    const dragged = useRef(false);

    const move = usePointerDrag<HTMLButtonElement>({
        threshold: DRAG_PX,
        onStart: (e) => {
            dragged.current = false;
            onSelect(e.currentTarget.dataset.block as Id);
        },
        onMove: ({ active }) => {
            if (active) onDragging(true);
        },
        onEnd: ({ active, current }, _, cancelled) => {
            onDragging(false);

            if (!active || cancelled) return;

            dragged.current = true;
            onDrop(current);
        },
    });

    return (Object.keys(placed) as Id[]).map((id) => {
        const at = placed[id];

        if (!at) return null;

        const { px, zone } = at;

        return (
            <div
                key={id}
                data-testid={`stage-${id}`}
                className="absolute"
                style={{ left: px.x, top: px.y, width: px.w, height: px.h }}
            >
                {preview(id, zone, { w: px.w, h: px.h }, at)}
                {!bare && (
                    <HudButton
                        data-block={id}
                        aria-label={nameOf(id)}
                        aria-pressed={selected === id}
                        className={cn(
                            'absolute inset-0 cursor-grab touch-none rounded-xl',
                            selected === id &&
                                'rounded-none outline-solid outline-hud-select'
                        )}
                        style={
                            selected === id
                                ? { outlineWidth: 2 / scale }
                                : undefined
                        }
                        onClick={() => {
                            if (!dragged.current) onSelect(id);
                        }}
                        {...move.handlers}
                    />
                )}
            </div>
        );
    });
}
