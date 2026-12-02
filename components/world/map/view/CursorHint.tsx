'use client';

import type { ReactNode } from 'react';

import { useElementSize } from '@/lib/hooks/common';
import type { HintPointer } from '@/lib/hooks/world';
import { hintPosition } from '@/lib/utils/world/hint-position';

export function CursorHint({
    pointer,
    children,
}: {
    pointer: HintPointer;
    children: ReactNode;
}) {
    const { ref, size } = useElementSize<HTMLDivElement>();

    const pos = hintPosition(pointer, pointer, size);

    return (
        <div
            ref={ref}
            data-testid="world-map-hint"
            className="pointer-events-none absolute z-10"
            style={{ left: pos.left, top: pos.top }}
        >
            {children}
        </div>
    );
}
