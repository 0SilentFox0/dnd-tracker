'use client';

import { useRef, useState } from 'react';

import { cellOf, nearestZone } from './stage-math';
import { StageBackdrop } from './StageBackdrop';
import { type BlockPreviewOf, StageBlocks } from './StageBlocks';
import { StageGuides } from './StageGuides';
import { StageResize } from './StageResize';
import { ZoneMarkers } from './ZoneMarkers';

import { HUD_FRAME_PANEL } from '@/components/hud';
import {
    type LayoutEditorOf,
    useDrawnShare,
    useZoomAnchor,
} from '@/lib/hooks/battle-interface';
import { useElementSize } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    HUD_PADDING_PX,
    type HudSize,
    type HudZone,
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
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: Id): string;
    preview: BlockPreviewOf<Id>;
    show: { zoom: number; grid: boolean; guides: boolean; preview: boolean };
    /** the picture's address */
    backdrop: string;
}) {
    const { view, selected, edit, draft, def } = editor;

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

    const { ref: scroller, onScroll } = useZoomAnchor({
        stage: ref,
        scale,
        zoom: show.zoom,
        screen,
        selected: selected.id
            ? resolved?.placed[selected.id]?.px
            : undefined,
    });

    const stageBox = useRef<HTMLDivElement>(null);

    useDrawnShare(stageBox, screen, view.setOpenShare);

    const editing = !show.preview;

    const cell = cellOf(screen);

    const [sizing, setSizing] = useState<HudSize | null>(null);

    const [moving, setMoving] = useState(false);

    const place = selected.id ? draft.blocks[selected.id] : null;

    const ghost =
        sizing && selected.id && place
            ? zoneRect(
                  def.hud.resizeBlock(draft.blocks, selected.id, sizing)[
                      selected.id
                  ] ?? place
              )
            : null;

    const drop = ({ x, y }: { x: number; y: number }) => {
        if (!ref.current) return;

        const box = ref.current.getBoundingClientRect();

        const zone = nearestZone(
            (Object.keys(view.zones) as HudZone[]).filter(
                (z) => view.zones[z] === 'free' || view.zones[z] === 'swap'
            ),
            { x: (x - box.left) / scale, y: (y - box.top) / scale },
            screen
        );

        if (zone) edit.move(zone);
    };

    return (
        <div ref={room} className="relative size-full">
            {/* absolute: a zoomed stage must not change the room it is fitted into */}
            <div
                ref={scroller}
                onScroll={onScroll}
                className="absolute inset-0 flex overflow-auto"
            >
                <div
                    className={cn(HUD_FRAME_PANEL, 'ie-frame m-auto shrink-0')}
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
                                selected={selected.id}
                                onSelect={selected.select}
                                onDrop={drop}
                                onDragging={setMoving}
                                scale={scale}
                                nameOf={nameOf}
                                preview={preview}
                                bare={!editing}
                            />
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
                                {moving && (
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
