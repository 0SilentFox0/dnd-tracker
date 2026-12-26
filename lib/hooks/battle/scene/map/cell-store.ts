import { sameCell } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle/grid';

/** The cell under the pointer, outside React state: only its subscribers render on a move. */
export interface CellStore {
    get(): GridPoint | null;
    set(cell: GridPoint | null): void;
    subscribe(listener: () => void): () => void;
}

export function createCellStore(): CellStore {
    let cell: GridPoint | null = null;

    const listeners = new Set<() => void>();

    return {
        get: () => cell,
        set: (next) => {
            if (sameCell(cell, next)) return;

            cell = next;
            listeners.forEach((l) => l());
        },
        subscribe: (l) => {
            listeners.add(l);

            return () => {
                listeners.delete(l);
            };
        },
    };
}
