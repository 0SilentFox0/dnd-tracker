import type { PointerEvent, ReactNode, RefObject } from 'react';

import type { TerrainPoint } from '@/lib/hooks/terrain';
import type { Size } from '@/lib/utils/terrain/viewport';

export interface CanvasPointer {
    down(p: TerrainPoint): void;
    move(p: TerrainPoint): void;
    up(p: TerrainPoint): void;
}

const MAX_CANVAS_PX = 2048;

interface TerrainCanvasProps {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    size: Size;
    pointer: CanvasPointer;
    overlay?: ReactNode;
}

export function TerrainCanvas({ canvasRef, size, pointer, overlay }: TerrainCanvasProps) {
    const canvasW = Math.min(size.w, MAX_CANVAS_PX);

    const pointAt = (e: PointerEvent<HTMLCanvasElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();

        return {
            x: ((e.clientX - rect.left) / (rect.width || 1)) * size.w,
            y: ((e.clientY - rect.top) / (rect.height || 1)) * size.h,
        };
    };

    return (
        <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden p-3">
            <div className="relative max-h-full max-w-full" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
                <canvas
                    ref={canvasRef}
                    width={canvasW}
                    height={Math.round((canvasW * size.h) / size.w)}
                    className="block h-full w-full cursor-crosshair touch-none"
                    style={{ aspectRatio: `${size.w} / ${size.h}` }}
                    onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        pointer.down(pointAt(e));
                    }}
                    onPointerMove={(e) => {
                        if (e.buttons) pointer.move(pointAt(e));
                    }}
                    onPointerUp={(e) => pointer.up(pointAt(e))}
                    onPointerCancel={(e) => pointer.up(pointAt(e))}
                />
                {overlay && (
                    <div data-terrain-overlay className="pointer-events-none absolute inset-0">
                        {overlay}
                    </div>
                )}
            </div>
        </div>
    );
}
