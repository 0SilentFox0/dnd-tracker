'use client';

import { useRef } from 'react';

import { StageBackdrop } from './StageBackdrop';
import type { BlockPreviewOf } from './StageBlocks';
import { StageGuides } from './StageGuides';
import { StageOverlays } from './StageOverlays';
import { StageScene } from './StageScene';
import { useResizeGhost } from './useResizeGhost';
import { useStageFit } from './useStageFit';

import { HUD_FRAME_PANEL } from '@/components/hud';
import {
    type LayoutEditorOf,
    useDrawnShare,
    useStageDrag,
    useZoomAnchor,
} from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import type { HudKey } from '@/lib/utils/common/hud-layout';

/** px between the gold frame and the stage it holds */
const FRAME_PX = 8;

interface StageShow {
    zoom: number;
    zoomTo(next: number): void;
    grid: boolean;
    guides: boolean;
    preview: boolean;
}

export function HudStage<Id extends string>({
    editor,
    nameOf,
    preview,
    show,
    backdrop,
    refusal,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
    preview: BlockPreviewOf<Id>;
    show: StageShow;
    /** the picture's address */
    backdrop: string;
    /** why the last edit of the selected block was refused */
    refusal?: string | null;
}) {
    const { view, selected } = editor;

    const { box: screen, resolved } = view;

    const ref = useRef<HTMLDivElement>(null);

    const { room, scale } = useStageFit(screen, show.zoom, FRAME_PX);

    const selectedPx = selected.id
        ? resolved?.placed[selected.id]?.px
        : undefined;

    const { ref: scroller, onScroll } = useZoomAnchor({
        stage: ref,
        scale,
        zoom: show.zoom,
        zoomTo: show.zoomTo,
        screen,
        selected:
            selected.id && selectedPx
                ? { id: selected.id, px: selectedPx }
                : undefined,
    });

    const stageBox = useRef<HTMLDivElement>(null);

    useDrawnShare(stageBox, screen, view.setOpenShare);

    const editing = !show.preview;

    const { ghost, setSizing } = useResizeGhost(editor);

    const dragging = useStageDrag(editor, ref, scale);

    return (
        <div ref={room} className="relative size-full">
            {/* absolute: a zoomed stage must not change the room it is fitted into */}
            <div
                ref={scroller}
                data-ie-keys=""
                onScroll={onScroll}
                onClick={(e) => {
                    const hit = (e.target as Element).closest(
                        '[data-block], [data-handle]'
                    );

                    if (!hit) selected.select(null);
                }}
                className="absolute inset-0 flex overflow-auto"
            >
                <div
                    className={cn(
                        HUD_FRAME_PANEL,
                        'ie-frame mx-auto mb-auto shrink-0'
                    )}
                    style={{ padding: FRAME_PX }}
                >
                    <div
                        ref={ref}
                        data-testid="hud-stage"
                        // under reduced motion a size transition would hide the new size from the zoom anchor
                        className="relative overflow-hidden bg-hud-panel-2 transition-none"
                        style={{
                            width: screen.w * scale,
                            height: screen.h * scale,
                        }}
                    >
                        <StageBackdrop url={backdrop} />
                        {editing && (
                            <StageGuides
                                scale={scale}
                                show={show}
                                at={
                                    selected.id
                                        ? resolved?.placed[selected.id]?.px
                                        : undefined
                                }
                            />
                        )}
                        <StageScene
                            ref={stageBox}
                            editor={editor}
                            view={{ scale, bare: !editing }}
                            dragging={dragging}
                            ghost={ghost}
                            nameOf={nameOf}
                            preview={preview}
                        />
                        {editing && (
                            <StageOverlays
                                editor={editor}
                                scale={scale}
                                dragged={!!dragging.drag}
                                refusal={refusal}
                                onPreview={setSizing}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
