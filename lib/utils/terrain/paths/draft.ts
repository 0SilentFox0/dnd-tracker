import type { Pt } from '@/lib/utils/terrain/paths/spline';

export interface PathDraftValue {
    kind: 'river' | 'road';
    width: number;
    roadStyle?: 'tract' | 'trail';
    pts: Pt[];
}

export interface PathDraft {
    get(): PathDraftValue | null;
    set(value: PathDraftValue | null): void;
    subscribe(listener: () => void): () => void;
}

/** In-progress stroke store: lets the overlay repaint on every move without touching scene or undo. */
export function createPathDraft(): PathDraft {
    let value: PathDraftValue | null = null;

    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set(next) {
            value = next;
            listeners.forEach((listener) => listener());
        },
        subscribe(listener) {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
    };
}
