import { useRef } from 'react';

import type { TerrainPoint } from './editor-types';

type Handler = (p: TerrainPoint) => void;

/** Remembers the last point of the stroke, so a save can finish it without a pointer event. */
export function useActiveStroke(pointer: Record<'down' | 'move' | 'up', Handler>, settle: () => void) {
    const at = useRef<TerrainPoint | null>(null);

    const finish = () => {
        const last = at.current;

        if (!last) return;

        at.current = null;
        pointer.up(last);
        settle();
    };

    return {
        active: () => at.current !== null,
        finish,
        down: (p: TerrainPoint) => {
            at.current = p;
            pointer.down(p);
        },
        move: (p: TerrainPoint) => {
            if (!at.current) return;

            at.current = p;
            pointer.move(p);
        },
        up: (p: TerrainPoint) => {
            if (at.current) at.current = p;

            finish();
        },
    };
}
