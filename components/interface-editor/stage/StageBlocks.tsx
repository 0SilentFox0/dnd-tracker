'use client';

import { type ReactNode, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { useEscape, usePointerDrag } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type {
    HudKey,
    HudPlacedBlock,
    HudSize,
    HudZone,
    ResolvedHudOf,
} from '@/lib/utils/common/hud-layout';

const DRAG_PX = 7;

type Point = { x: number; y: number };

/** The block as its screen draws it, inside a slot of the same pixels */
export type BlockPreviewOf<Id extends string> = (
    id: HudKey<Id>,
    zone: HudZone,
    size: HudSize,
    look: Pick<HudPlacedBlock, 'pad' | 'style' | 'bare'>
) => ReactNode;

/** Keeps its size in the window on a scaled stage */
function LockBadge({ id, scale }: { id: string; scale: number }) {
    return (
        <span
            data-testid={`locked-${id}`}
            aria-hidden
            className="pointer-events-none absolute right-0 top-0 z-50 flex origin-top-right items-center justify-center rounded-lg border border-hud-accent bg-hud-panel p-1 text-hud-accent-fg"
            style={{ scale: String(1 / scale) }}
        >
            <Lock className="size-4" />
        </span>
    );
}

interface StageSelection<Id extends string> {
    id: HudKey<Id> | null;
    select(id: HudKey<Id>): void;
    /** blocks a refusal is about */
    blamed: readonly HudKey<Id>[];
    locked(id: HudKey<Id>): boolean;
}

interface BlockDrag<Id extends string> {
    move(id: HudKey<Id>, pointer: Point, delta: Point): void;
    drop(id: HudKey<Id>, pointer: Point): void;
    cancel(): void;
}

export function StageBlocks<Id extends string>({
    placed,
    selection,
    drag,
    nameOf,
    preview,
    scale,
    bare = false,
}: {
    placed: ResolvedHudOf<HudKey<Id>>['placed'];
    selection: StageSelection<Id>;
    /** `pointer` is in the window */
    drag: BlockDrag<Id>;
    /** what the stage is scaled by: the outline keeps its width in the window */
    scale: number;
    nameOf(id: HudKey<Id>): string;
    preview: BlockPreviewOf<Id>;
    /** the blocks alone, as in the game */
    bare?: boolean;
}) {
    const dragged = useRef(false);

    const [dragging, setDragging] = useState(false);

    const keyOf = (el: HTMLElement) => el.dataset.key as HudKey<Id>;

    const move = usePointerDrag<HTMLButtonElement>({
        threshold: DRAG_PX,
        onStart: (e) => {
            dragged.current = false;
            selection.select(keyOf(e.currentTarget));
        },
        onMove: ({ active, current, delta }, e) => {
            if (!active) return;

            setDragging(true);
            drag.move(keyOf(e.currentTarget), current, delta);
        },
        onEnd: ({ active, current }, e, cancelled) => {
            setDragging(false);

            if (!active) return;

            dragged.current = true;

            if (cancelled) drag.cancel();
            else drag.drop(keyOf(e.currentTarget), current);
        },
    });

    useEscape(
        dragging,
        () => {
            move.cancel();
            dragged.current = true;
            setDragging(false);
            drag.cancel();
        },
        { capture: true }
    );

    return (Object.keys(placed) as HudKey<Id>[]).map((id) => {
        const at = placed[id];

        if (!at) return null;

        const { px, zone } = at;

        const selected = selection.id === id;

        const blamed = selection.blamed.includes(id);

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
                        data-block=""
                        data-key={id}
                        data-blamed={blamed || undefined}
                        aria-label={nameOf(id)}
                        aria-pressed={selected}
                        className={cn(
                            'absolute inset-0 cursor-grab touch-none rounded-xl',
                            selected &&
                                'rounded-none outline-solid outline-hud-select',
                            blamed && 'outline-solid outline-hud-danger'
                        )}
                        style={
                            selected || blamed
                                ? { outlineWidth: (blamed ? 4 : 2) / scale }
                                : undefined
                        }
                        onClick={() => {
                            if (!dragged.current) selection.select(id);
                        }}
                        {...move.handlers}
                    />
                )}
                {!bare && selection.locked(id) && (
                    <LockBadge id={id} scale={scale} />
                )}
            </div>
        );
    });
}
