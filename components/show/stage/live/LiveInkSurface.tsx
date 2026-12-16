'use client';

import { useEffect, useRef } from 'react';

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
    const drawing = useRef<number | null>(null);

    const endRef = useRef(ink.end);

    useEffect(() => {
        endRef.current = ink.end;
    });

    useEffect(
        () => () => {
            if (drawing.current !== null) endRef.current();
        },
        []
    );

    const point = (e: React.PointerEvent<HTMLDivElement>): Point => {
        const r = e.currentTarget.getBoundingClientRect();

        return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };

    const finish = () => {
        if (drawing.current === null) return;

        drawing.current = null;
        ink.end();
    };

    return (
        <div
            data-live-surface
            className="show-live-surface absolute inset-0"
            onPointerDown={(e) => {
                if (drawing.current !== null) return;

                drawing.current = e.pointerId;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                ink.begin(point(e));
            }}
            onPointerMove={(e) => {
                if (drawing.current === e.pointerId) ink.move(point(e));
            }}
            onPointerUp={(e) => {
                if (drawing.current === e.pointerId) finish();
            }}
            onPointerCancel={(e) => {
                if (drawing.current === e.pointerId) finish();
            }}
            onLostPointerCapture={(e) => {
                if (drawing.current === e.pointerId) finish();
            }}
        />
    );
}
