import type { WorldViewPatch } from '@/lib/schemas/world-events';
import type { WorldView } from '@/types/world';

function merge<T extends { id: string }>(
    items: T[],
    set: T[] = [],
    gone: string[] = []
): T[] {
    const next = new Map(items.map((item) => [item.id, item]));

    for (const id of gone) next.delete(id);

    for (const item of set) next.set(item.id, item);

    return [...next.values()];
}

/** The server's order is kept: markers by `sortOrder`, notes by date. */
export function patchView(view: WorldView, patch: WorldViewPatch): WorldView {
    const markers = merge(view.markers, patch.markers, patch.goneMarkers).sort(
        (a, b) => a.sortOrder - b.sortOrder
    );

    const shown = new Set(markers.map((m) => m.id));

    const notes = merge(view.notes, patch.notes, patch.goneNotes)
        .filter((note) => shown.has(note.markerId))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const known = new Set(view.reveals.map((r) => JSON.stringify(r)));

    const reveals = patch.reveals?.filter((r) => !known.has(JSON.stringify(r)));

    return {
        ...view,
        markers,
        notes,
        heroes: merge(view.heroes, patch.heroes, patch.goneHeroes),
        reveals: [...view.reveals, ...(reveals ?? [])],
    };
}
