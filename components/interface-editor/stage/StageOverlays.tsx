'use client';

import { RefusalBubble } from '../RefusalBubble';
import { cellOf } from './stage-math';
import { StageResize } from './StageResize';
import { ZoneMarkers } from './ZoneMarkers';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import type { HudSize } from '@/lib/utils/common/hud-layout';

/** What lies over the stage in window pixels: handles, the refusal and the zones */
export function StageOverlays<Id extends string>({
    editor,
    scale,
    dragged,
    refusal,
    onPreview,
}: {
    editor: LayoutEditorOf<Id>;
    scale: number;
    /** a block is under the pointer */
    dragged: boolean;
    refusal?: string | null;
    onPreview(size: Partial<HudSize> | null): void;
}) {
    const { selected, view } = editor;

    const px = selected.id
        ? view.resolved?.placed[selected.id]?.px
        : undefined;

    return (
        <>
            <StageResize
                editor={editor}
                scale={scale}
                cell={cellOf(view.box)}
                onPreview={onPreview}
            />
            {refusal && px && (
                <RefusalBubble
                    text={refusal}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{
                        left: (px.x + px.w / 2) * scale,
                        top: (px.y + px.h / 2) * scale,
                    }}
                />
            )}
            {dragged && <ZoneMarkers editor={editor} scale={scale} />}
        </>
    );
}
