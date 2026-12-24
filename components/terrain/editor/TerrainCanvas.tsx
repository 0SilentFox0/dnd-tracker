import { type PointerEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { BrushCursor } from './BrushCursor';
import { BusyNote } from './BusyNote';
import { ZoomControls } from './ZoomControls';

import type { TerrainPoint, TerrainViewport } from '@/lib/hooks/terrain';
import type { Size } from '@/lib/utils/terrain/viewport';

export interface CanvasPointer {
    down(p: TerrainPoint): void;
    move(p: TerrainPoint): void;
    up(p: TerrainPoint): void;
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
    /** Covers the blank canvas until its WebGL context is back. */
    contextLost?: boolean;
    /** The first picture is not there yet. */
    loading?: boolean;
}

export function TerrainCanvas({ canvasRef, size, pointer, viewport, overlay, cursor, contextLost, loading }: TerrainCanvasProps) {
    const t = useTranslations('terrain.contextLost');

    const tc = useTranslations('terrain.canvas');

    const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

    const pendingHover = useRef<{ x: number; y: number } | null>(null);

    const hoverFrame = useRef(0);

    // One cursor re-render per frame however many pointer events arrive.
    const scheduleHover = (p: { x: number; y: number } | null) => {
        pendingHover.current = p;

        if (hoverFrame.current) return;

        hoverFrame.current = requestAnimationFrame(() => {
            hoverFrame.current = 0;
            setHover(pendingHover.current);
        });
    };

    useEffect(() => () => cancelAnimationFrame(hoverFrame.current), []);

    const { view, cssScale, gestures, spaceHeld } = viewport;

    const showCursor = !!cursor && !!hover && !spaceHeld;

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

                    if (gestures.panStart(e)) {
                        e.preventDefault();

                        return;
                    }

                    pointer.down(viewport.toScenePoint(e));
                }}
                onPointerMove={(e) => {
                    if (gestures.panMove(e)) return;

                    scheduleHover(localPoint(e));

                    if (e.buttons) {
                        const native = e.nativeEvent;

                        const batch = native.getCoalescedEvents?.() ?? [];

                        for (const c of batch.length > 0 ? batch : [native]) {
                            pointer.move(viewport.toScenePoint({ clientX: c.clientX, clientY: c.clientY, altKey: e.altKey }));
                        }
                    } else pointer.hover(viewport.toScenePoint(e));
                }}
                onPointerUp={(e) => {
                    if (!gestures.panEnd(e)) pointer.up(viewport.toScenePoint(e));
                }}
                onPointerCancel={(e) => {
                    if (!gestures.panEnd(e)) pointer.up(viewport.toScenePoint(e));
                }}
                onPointerLeave={() => {
                    scheduleHover(null);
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
            {showCursor && cursor && hover && (
                <BrushCursor at={hover} diameter={2 * cursor.size * cssScale} dashed={cursor.dashed} />
            )}
            <ZoomControls viewport={viewport} />
            {loading && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                    <BusyNote>{tc('loading')}</BusyNote>
                </div>
            )}
            {contextLost && (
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
