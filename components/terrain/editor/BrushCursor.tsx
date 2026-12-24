import type { RefObject } from 'react';

interface BrushCursorProps {
    /** `useBrushRing` places it. */
    ringRef: RefObject<HTMLDivElement | null>;
    diameter: number;
    dashed: boolean;
}

export function BrushCursor({ ringRef, diameter, dashed }: BrushCursorProps) {
    return (
        <div
            ref={ringRef}
            data-brush-cursor
            aria-hidden
            className="pointer-events-none absolute rounded-full border border-hud-text"
            style={{
                left: 0,
                top: 0,
                width: diameter,
                height: diameter,
                borderStyle: dashed ? 'dashed' : 'solid',
                boxShadow: '0 0 0 1px rgb(0 0 0 / 0.7), inset 0 0 0 1px rgb(0 0 0 / 0.7)',
            }}
        />
    );
}
