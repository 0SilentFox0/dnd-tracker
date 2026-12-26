import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

export interface BrushRing {
    ref: RefObject<HTMLDivElement | null>;
    /** The pointer is over the canvas. */
    over: boolean;
    /** In CSS pixels of the canvas box; null = the pointer left. */
    moveTo(p: { x: number; y: number } | null): void;
}

/** Moves the ring of the brush without a render: the pointer moves every frame and the editor around it is large. */
export function useBrushRing(): BrushRing {
    const ref = useRef<HTMLDivElement>(null);

    const at = useRef({ x: 0, y: 0 });

    const [over, setOver] = useState(false);

    const place = () => {
        if (ref.current) ref.current.style.transform = `translate(${at.current.x}px, ${at.current.y}px) translate(-50%, -50%)`;
    };

    // the ring appears with the render that `moveTo` asked for, or later with another tool
    useLayoutEffect(place);

    return {
        ref,
        over,
        moveTo: (p) => {
            setOver(p !== null);

            if (!p) return;

            at.current = p;
            place();
        },
    };
}
