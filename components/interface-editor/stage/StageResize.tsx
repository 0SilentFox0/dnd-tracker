'use client';

import { type CSSProperties, useRef, useState } from 'react';

import { grownBy } from './stage-math';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { useEscape, usePointerDrag } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';
import { HUD_ZONES, type HudSize } from '@/lib/utils/common/hud-layout';

const HIT_PX = 16;

/** the touch hit area; no wider than the way to the next handle, half a side of the block */
const TOUCH_PX = 40;

const touchPx = (side: number) => clamp(side / 2, HIT_PX, TOUCH_PX);

const LABEL_PX = 26;

type Edge = -1 | 0 | 1;

const HANDLES: Record<string, { x: Edge; y: Edge }> = {
    nw: { x: -1, y: -1 },
    n: { x: 0, y: -1 },
    ne: { x: 1, y: -1 },
    e: { x: 1, y: 0 },
    se: { x: 1, y: 1 },
    s: { x: 0, y: 1 },
    sw: { x: -1, y: 1 },
    w: { x: -1, y: 0 },
};

/** A block grows from its zone, so the edge it is anchored by does not move */
const moves = (edge: Edge, anchor: 0 | 0.5 | 1) =>
    edge === 0 || anchor === 0.5 || edge === (anchor === 0 ? 1 : -1);

const cursorOf = ({ x, y }: { x: Edge; y: Edge }) => {
    if (!x) return 'ns-resize';

    if (!y) return 'ew-resize';

    return x === y ? 'nwse-resize' : 'nesw-resize';
};

/** The stage clips: above the block, else below it, else inside */
const labelTopOf = (
    { top, bottom }: { top: number; bottom: number },
    height: number
) => {
    if (top >= LABEL_PX) return top - LABEL_PX;

    return height - bottom >= LABEL_PX ? bottom + 6 : top + 6;
};

function Handle({
    name,
    edges,
    active,
    at,
    hit,
    drag,
}: {
    name: string;
    edges: { x: Edge; y: Edge };
    active: boolean;
    /** the middle of the handle, in window pixels of the stage */
    at: { x: number; y: number };
    hit: HudSize;
    drag: ReturnType<typeof usePointerDrag<HTMLDivElement>>['handlers'];
}) {
    return (
        <div
            aria-hidden
            data-testid={`handle-${name}`}
            data-handle={name}
            data-active={active || undefined}
            // an inert handle still takes the pointer, so pulling it moves nothing
            className={cn(
                'absolute z-10 flex touch-none items-center justify-center',
                active ? 'ie-handle' : 'cursor-default'
            )}
            style={
                {
                    width: HIT_PX,
                    height: HIT_PX,
                    left: at.x - HIT_PX / 2,
                    top: at.y - HIT_PX / 2,
                    cursor: active ? cursorOf(edges) : undefined,
                    '--hit-w': `${hit.w}px`,
                    '--hit-h': `${hit.h}px`,
                } as CSSProperties
            }
            {...(active && drag)}
        >
            <span
                className={
                    active
                        ? 'size-2.5 border-2 border-hud-select bg-[var(--palette-art-ink)]'
                        : 'size-1.5 border border-hud-muted opacity-70'
                }
            />
        </div>
    );
}

/** Handles and size label of the selected block, in window pixels; keys are `useEditorShortcuts` */
export function StageResize<Id extends string>({
    editor,
    scale,
    cell,
    onPreview,
}: {
    editor: LayoutEditorOf<Id>;
    scale: number;
    cell: HudSize;
    /** the sides being dragged, in cells */
    onPreview(size: Partial<HudSize> | null): void;
}) {
    const { view, selected, draft, edit } = editor;

    const place = selected.id ? draft.blocks[selected.id] : null;

    const dragged = useRef(HANDLES.se);

    const placed = selected.id
        ? view.resolved?.placed[selected.id]
        : undefined;

    const [sizing, setSizing] = useState(false);

    /** only the sides the handle has moved by a cell or more */
    const sizeAt = (delta: { x: number; y: number }) => {
        if (!place || !placed) return null;

        const { ax, ay } = HUD_ZONES[place.z];

        const { x, y } = dragged.current;

        const byX = x ? grownBy(delta.x / scale, cell.w, ax, x) : 0;

        const byY = y ? grownBy(delta.y / scale, cell.h, ay, y) : 0;

        return byX || byY
            ? {
                  ...(byX && { w: placed.cells.w + byX }),
                  ...(byY && { h: placed.cells.h + byY }),
              }
            : null;
    };

    const stop = () => {
        setSizing(false);
        onPreview(null);
    };

    const drag = usePointerDrag<HTMLDivElement>({
        onStart: (e) => {
            dragged.current = HANDLES[e.currentTarget.dataset.handle as string];
        },
        onMove: ({ delta, current }) => {
            const next = sizeAt(delta);

            setSizing(true);
            onPreview(next);

            if (next) editor.check(next, current);
            else editor.say(null, current);
        },
        onEnd: ({ delta, current }, _, cancelled) => {
            const next = sizeAt(delta);

            stop();

            if (next && !cancelled) edit.resize(next, current);
        },
    });

    useEscape(
        sizing,
        () => {
            drag.cancel();
            stop();
            editor.say(null, 'block');
        },
        { capture: true }
    );

    const px = selected.id ? view.resolved?.placed[selected.id]?.px : undefined;

    if (!place || !px) return null;

    const { ax, ay } = HUD_ZONES[place.z];

    const labelTop = labelTopOf(
        { top: px.y * scale, bottom: (px.y + px.h) * scale },
        view.box.h * scale
    );

    return (
        <>
            <div
                data-testid="selection-size"
                className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-sm bg-hud-select px-1.5 text-xs font-semibold leading-5 text-[var(--palette-art-ink)] tabular-nums"
                style={{ left: (px.x + px.w / 2) * scale, top: labelTop }}
            >
                {Math.round(px.w)} × {Math.round(px.h)}
            </div>
            {Object.entries(place.lock ? {} : HANDLES).map(([name, edges]) => (
                <Handle
                    key={name}
                    name={name}
                    edges={edges}
                    active={moves(edges.x, ax) && moves(edges.y, ay)}
                    at={{
                        x: (px.x + (px.w * (edges.x + 1)) / 2) * scale,
                        y: (px.y + (px.h * (edges.y + 1)) / 2) * scale,
                    }}
                    hit={{
                        w: touchPx(px.w * scale),
                        h: touchPx(px.h * scale),
                    }}
                    drag={drag.handlers}
                />
            ))}
        </>
    );
}
