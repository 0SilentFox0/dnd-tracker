'use client';

import { grownBy } from './stage-math';

import { HUD_ZONES } from '@/lib/constants/battle/hud';
import type { LayoutEditor } from '@/lib/hooks/battle-interface';
import { usePointerDrag } from '@/lib/hooks/common';
import type { HudSize } from '@/types/battle/interface';

const HANDLE_PX = 16;

/** The corner of the selected block away from its anchor; the keyboard way is in `BlockPanel` */
export function StageResize({
    editor,
    scale,
    cell,
    onPreview,
}: {
    editor: LayoutEditor;
    scale: number;
    cell: HudSize;
    onPreview(size: HudSize | null): void;
}) {
    const { view, selected, draft, edit } = editor;

    const place = selected.id ? draft.blocks[selected.id] : null;

    const sizeAt = (delta: { x: number; y: number }) => {
        if (!place) return null;

        const { ax, ay } = HUD_ZONES[place.z];

        return {
            w: place.w + grownBy(delta.x / scale, cell.w, ax),
            h: place.h + grownBy(delta.y / scale, cell.h, ay),
        };
    };

    const drag = usePointerDrag<HTMLDivElement>({
        onMove: ({ delta }) => onPreview(sizeAt(delta)),
        onEnd: ({ delta }, _, cancelled) => {
            const next = sizeAt(delta);

            onPreview(null);

            if (next && !cancelled) edit.resize(next);
        },
    });

    const px = selected.id ? view.resolved?.placed[selected.id]?.px : undefined;

    if (!place || !px) return null;

    const left = HUD_ZONES[place.z].ax === 1;

    const top = HUD_ZONES[place.z].ay === 1;

    return (
        <div
            aria-hidden
            data-testid="resize-handle"
            className="absolute z-10 touch-none rounded-sm border border-hud-accent bg-hud-accent"
            style={{
                width: HANDLE_PX,
                height: HANDLE_PX,
                left: (px.x + (left ? 0 : px.w)) * scale - HANDLE_PX / 2,
                top: (px.y + (top ? 0 : px.h)) * scale - HANDLE_PX / 2,
                cursor: left === top ? 'nwse-resize' : 'nesw-resize',
            }}
            {...drag.handlers}
        />
    );
}
