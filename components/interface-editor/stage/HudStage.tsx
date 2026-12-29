'use client';

import { useRef, useState } from 'react';

import { RefusalBubble } from '../RefusalBubble';
import { DragPreview } from './DragPreview';
import { cellOf } from './stage-math';
import { StageBackdrop } from './StageBackdrop';
import { type BlockPreviewOf, StageBlocks } from './StageBlocks';
import { StageGuides } from './StageGuides';
import { StageResize } from './StageResize';
import { ZoneMarkers } from './ZoneMarkers';

import { HUD_FRAME_PANEL } from '@/components/hud';
import {
    type LayoutEditorOf,
    useDrawnShare,
    useStageDrag,
    useZoomAnchor,
} from '@/lib/hooks/battle-interface';
import { useElementSize } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    blamedBy,
    HUD_PADDING_PX,
    type HudKey,
    type HudSize,
    zoneRect,
} from '@/lib/utils/common/hud-layout';

/** px between the gold frame and the stage it holds */
const FRAME_PX = 8;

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
    show: {
        zoom: number;
        zoomTo(next: number): void;
        grid: boolean;
        guides: boolean;
        preview: boolean;
    };
    /** the picture's address */
    backdrop: string;
    /** why the last edit of the selected block was refused */
    refusal?: string | null;
}) {
    const { view, selected, draft, def } = editor;

    const { box: screen, resolved } = view;

    const { ref: room, size } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const ref = useRef<HTMLDivElement>(null);

    const fit =
        size.width && size.height
            ? Math.min(
                  (size.width - 2 * FRAME_PX) / screen.w,
                  (size.height - 2 * FRAME_PX) / screen.h
              )
            : 1;

    const scale = fit * show.zoom;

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

    const cell = cellOf(screen);

    const [sizing, setSizing] = useState<Partial<HudSize> | null>(null);

    const { drag, ...dragging } = useStageDrag(editor, ref, scale);

    const place = selected.id ? draft.blocks[selected.id] : null;

    const ghost =
        sizing && selected.id && place
            ? zoneRect(
                  def.hud.resizeBlock(draft.blocks, selected.id, {
                      w: place.w,
                      h: place.h,
                      ...sizing,
                  })[selected.id] ?? place
              )
            : null;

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
                    className={cn(HUD_FRAME_PANEL, 'ie-frame mx-auto mb-auto shrink-0')}
                    style={{ padding: FRAME_PX }}
                >
                    <div
                        ref={ref}
                        data-testid="hud-stage"
                        className="relative overflow-hidden bg-hud-panel-2"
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
                        <div
                            ref={stageBox}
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
                                    blamed: editor.notice
                                        ? blamedBy(editor.notice.refusal)
                                        : [],
                                    locked: (id) => !!draft.blocks[id]?.lock,
                                }}
                                drag={dragging}
                                scale={scale}
                                nameOf={nameOf}
                                preview={preview}
                                bare={!editing}
                            />
                            {editing && drag && (
                                <DragPreview
                                    drag={drag}
                                    placed={resolved?.placed ?? {}}
                                    preview={preview}
                                    nameOf={nameOf}
                                    scale={scale}
                                />
                            )}
                            {editing && ghost && (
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
                        {editing && (
                            <>
                                <StageResize
                                    editor={editor}
                                    scale={scale}
                                    cell={cell}
                                    onPreview={setSizing}
                                />
                                {refusal && selectedPx && (
                                    <RefusalBubble
                                        text={refusal}
                                        className="absolute -translate-x-1/2 -translate-y-1/2"
                                        style={{
                                            left:
                                                (selectedPx.x +
                                                    selectedPx.w / 2) *
                                                scale,
                                            top:
                                                (selectedPx.y +
                                                    selectedPx.h / 2) *
                                                scale,
                                        }}
                                    />
                                )}
                                {drag && (
                                    <ZoneMarkers
                                        editor={editor}
                                        scale={scale}
                                    />
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
