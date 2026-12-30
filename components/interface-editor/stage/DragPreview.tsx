'use client';

import type { BlockPreviewOf } from './StageBlocks';

import type { useStageDrag } from '@/lib/hooks/battle-interface';
import type { HudKey, Rect, ResolvedHudOf } from '@/lib/utils/common/hud-layout';

function Footprint({ rect, scale, swap }: { rect: Rect; scale: number; swap?: string }) {
    return (
        <div
            data-testid={swap ? 'footprint-swap' : 'footprint'}
            className="absolute flex items-center justify-center overflow-hidden rounded-xl border-hud-accent bg-hud-accent/20"
            style={{
                left: rect.x,
                top: rect.y,
                width: rect.w,
                height: rect.h,
                borderWidth: 3 / scale,
                borderStyle: swap ? 'dashed' : 'solid',
            }}
        >
            {swap && (
                <span
                    className="rounded-sm bg-hud-panel px-1 text-hud-accent-fg"
                    style={{ fontSize: 14 / scale }}
                >
                    {swap}
                </span>
            )}
        </div>
    );
}

/** In screen pixels: where the drop would put the blocks, and a faint copy under the pointer */
export function DragPreview<Id extends string>({
    drag,
    placed,
    preview,
    nameOf,
    scale,
}: {
    drag: NonNullable<ReturnType<typeof useStageDrag<Id>>['drag']>;
    placed: ResolvedHudOf<HudKey<Id>>['placed'];
    preview: BlockPreviewOf<Id>;
    nameOf(id: HudKey<Id>): string;
    scale: number;
}) {
    const { id, delta, spot } = drag;

    const at = placed[id];

    return (
        <div aria-hidden className="pointer-events-none absolute inset-0">
            {spot && !spot.stay && <Footprint rect={spot.rect} scale={scale} />}
            {spot?.swap && (
                <Footprint
                    rect={spot.swap.rect}
                    scale={scale}
                    swap={nameOf(spot.swap.id)}
                />
            )}
            {at && (
                <div
                    data-ghost=""
                    data-testid="drag-ghost"
                    className="absolute opacity-50"
                    style={{
                        left: at.px.x + delta.x,
                        top: at.px.y + delta.y,
                        width: at.px.w,
                        height: at.px.h,
                    }}
                >
                    {preview(id, at.zone, { w: at.px.w, h: at.px.h }, at)}
                </div>
            )}
        </div>
    );
}
