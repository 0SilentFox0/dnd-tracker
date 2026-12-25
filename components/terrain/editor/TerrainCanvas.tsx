import type { PointerEvent, ReactNode, RefObject } from 'react';
import { useTranslations } from 'next-intl';

import { BrushCursor } from './BrushCursor';
import { BusyNote } from './BusyNote';
import { ZoomControls } from './ZoomControls';

import { type TerrainPoint, type TerrainViewport, useBrushRing, useTerrainPointers } from '@/lib/hooks/terrain';
import type { Size } from '@/lib/utils/terrain/viewport';

export interface CanvasPointer {
    down(p: TerrainPoint): void;
    move(p: TerrainPoint): void;
    up(p: TerrainPoint): void;
    /** Takes back the stroke under way: it was the first finger of a pinch. */
    cancel(): void;
    hover(p: TerrainPoint | null): void;
}

interface TerrainCanvasProps {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    size: Size;
    pointer: CanvasPointer;
    viewport: TerrainViewport;
    overlay?: ReactNode;
    /** Brush ring in scene units; null hides it (extra tools). */
    cursor: { size: number; dashed: boolean } | null;
    /** What lies over the blank canvas: the first picture is not there yet, or its WebGL context is lost. */
    cover?: 'loading' | 'contextLost';
}

export function TerrainCanvas({ canvasRef, size, pointer, viewport, overlay, cursor, cover }: TerrainCanvasProps) {
    const t = useTranslations('terrain.contextLost');

    const tc = useTranslations('terrain.canvas');

    const ring = useBrushRing();

    const pointers = useTerrainPointers(canvasRef, viewport.pinch);

    const { view, cssScale, gestures, spaceHeld } = viewport;

    const showCursor = !!cursor && ring.over && !spaceHeld;

    const localPoint = (e: PointerEvent<HTMLCanvasElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();

        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    return (
        <div className="relative min-w-0 flex-1 select-none overflow-hidden rounded-xl border border-hud-accent-2 bg-hud-inset">
            <canvas
                ref={canvasRef}
                className={`absolute inset-0 block h-full w-full touch-none ${
                    spaceHeld ? 'cursor-grab' : showCursor ? 'cursor-none' : 'cursor-crosshair'
                }`}
                // a native drag (e.g. of a page selected with Ctrl+A) would cancel the pointer in the middle of a stroke
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture?.(e.pointerId);

                    const { draw, cancel } = pointers.down(e);

                    if (cancel) {
                        pointer.cancel();
                        ring.moveTo(null);
                        pointer.hover(null);
                    }

                    if (!draw) return;

                    if (gestures.panStart(e)) {
                        e.preventDefault();

                        return;
                    }

                    pointer.down(viewport.toScenePoint(e));
                }}
                onPointerMove={(e) => {
                    if (!pointers.move(e) || gestures.panMove(e)) return;

                    ring.moveTo(localPoint(e));

                    if (e.buttons) {
                        const native = e.nativeEvent;

                        const batch = native.getCoalescedEvents?.() ?? [];

                        for (const c of batch.length > 0 ? batch : [native]) {
                            pointer.move(viewport.toScenePoint({ clientX: c.clientX, clientY: c.clientY, altKey: e.altKey }));
                        }
                    } else pointer.hover(viewport.toScenePoint(e));
                }}
                onPointerUp={(e) => {
                    if (pointers.up(e) && !gestures.panEnd(e)) pointer.up(viewport.toScenePoint(e));
                }}
                onPointerCancel={(e) => {
                    if (pointers.up(e) && !gestures.panEnd(e)) pointer.up(viewport.toScenePoint(e));
                }}
                onPointerLeave={() => {
                    ring.moveTo(null);
                    pointer.hover(null);
                }}
            />
            {overlay && (
                <div
                    data-terrain-overlay
                    className="pointer-events-none absolute top-0 left-0 origin-top-left"
                    style={{
                        width: size.w,
                        height: size.h,
                        transform: `translate(${-view.x * cssScale}px, ${-view.y * cssScale}px) scale(${cssScale})`,
                    }}
                >
                    {overlay}
                </div>
            )}
            {showCursor && cursor && (
                <BrushCursor ringRef={ring.ref} diameter={2 * cursor.size * cssScale} dashed={cursor.dashed} />
            )}
            <ZoomControls viewport={viewport} />
            {cover === 'loading' && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                    <BusyNote>{tc('loading')}</BusyNote>
                </div>
            )}
            {cover === 'contextLost' && (
                <div
                    role="status"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-hud-inset p-6 text-center"
                >
                    <p className="text-hud-ink">{t('title')}</p>
                    <p className="max-w-md text-sm text-hud-muted">{t('description')}</p>
                </div>
            )}
        </div>
    );
}
