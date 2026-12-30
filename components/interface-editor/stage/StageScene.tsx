'use client';

import type { RefObject } from 'react';

import { DragPreview } from './DragPreview';
import { cellOf } from './stage-math';
import { type BlockPreviewOf, StageBlocks } from './StageBlocks';

import type {
    LayoutEditorOf,
    useStageDrag,
} from '@/lib/hooks/battle-interface';
import {
    blamedBy,
    HUD_PADDING_PX,
    type HudKey,
    type Rect,
} from '@/lib/utils/common/hud-layout';

/** Everything drawn in screen pixels and scaled as one: blocks, the drag and the resize outline */
export function StageScene<Id extends string>({
    ref,
    editor,
    view: { scale, bare },
    dragging: { drag, ...handlers },
    ghost,
    nameOf,
    preview,
}: {
    ref: RefObject<HTMLDivElement | null>;
    editor: LayoutEditorOf<Id>;
    view: { scale: number; bare: boolean };
    dragging: ReturnType<typeof useStageDrag<Id>>;
    /** the cells a resize in progress would take */
    ghost: Rect | null;
    nameOf(id: HudKey<Id>): string;
    preview: BlockPreviewOf<Id>;
}) {
    const { selected, draft, notice } = editor;

    const { box: screen, resolved } = editor.view;

    const cell = cellOf(screen);

    return (
        <div
            ref={ref}
            className="absolute left-0 top-0 origin-top-left"
            style={{
                width: screen.w,
                height: screen.h,
                transform: `scale(${scale})`,
            }}
        >
            <StageBlocks
                placed={resolved?.placed ?? {}}
                selection={{
                    id: selected.id,
                    select: selected.select,
                    blamed: notice ? blamedBy(notice.refusal) : [],
                    locked: (id) => !!draft.blocks[id]?.lock,
                }}
                drag={handlers}
                scale={scale}
                nameOf={nameOf}
                preview={preview}
                bare={bare}
            />
            {!bare && drag && (
                <DragPreview
                    drag={drag}
                    placed={resolved?.placed ?? {}}
                    preview={preview}
                    nameOf={nameOf}
                    scale={scale}
                />
            )}
            {!bare && ghost && (
                <div
                    className="pointer-events-none absolute border-dashed border-hud-select"
                    style={{
                        borderWidth: 2 / scale,
                        left: HUD_PADDING_PX + ghost.x * cell.w,
                        top: HUD_PADDING_PX + ghost.y * cell.h,
                        width: ghost.w * cell.w,
                        height: ghost.h * cell.h,
                    }}
                />
            )}
        </div>
    );
}
