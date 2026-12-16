'use client';

import { useRef } from 'react';

type Point = [number, number];

export function LiveInkSurface({
    ink,
}: {
    ink: {
        begin(p: Point): void;
        move(p: Point): void;
        end(): void;
    };
}) {
    const drawing = useRef(false);

    const point = (e: React.PointerEvent<HTMLDivElement>): Point => {
        const r = e.currentTarget.getBoundingClientRect();

        return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };

    const finish = () => {
        if (!drawing.current) return;

        drawing.current = false;
        ink.end();
    };

    return (
        <div
            data-live-surface
            className="show-live-surface absolute inset-0"
            onPointerDown={(e) => {
                drawing.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                ink.begin(point(e));
            }}
            onPointerMove={(e) => {
                if (drawing.current) ink.move(point(e));
            }}
            onPointerUp={finish}
            onPointerCancel={finish}
        />
    );
}
