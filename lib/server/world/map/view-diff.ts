import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { WorldView, WorldViewPatch } from '@/types/campaign/world';

function changesOf<T extends { id: string }>(before: T[], after: T[]) {
    const old = new Map(before.map((item) => [item.id, item]));

    const left = new Set(after.map((item) => item.id));

    const set = after.filter((item) => !jsonEqual(item, old.get(item.id)));

    const gone = before.flatMap(({ id }) => (left.has(id) ? [] : [id]));

    return {
        set: set.length ? set : undefined,
        gone: gone.length ? gone : undefined,
    };
}

/** 'reload' = the map itself, its layers or its fog changed: too much for a patch. */
export function diffViews(
    before: WorldView,
    after: WorldView
): WorldViewPatch | 'reload' | null {
    if (
        before.fog !== after.fog ||
        !jsonEqual(before.map, after.map) ||
        !jsonEqual(before.maps, after.maps) ||
        !jsonEqual(before.layers, after.layers)
    )
        return 'reload';

    const known = new Set(before.reveals.map((r) => JSON.stringify(r)));

    const reveals = after.reveals.filter((r) => !known.has(JSON.stringify(r)));

    const markers = changesOf(before.markers, after.markers);

    const heroes = changesOf(before.heroes, after.heroes);

    const notes = changesOf(before.notes, after.notes);

    const patch: WorldViewPatch = {
        markers: markers.set,
        goneMarkers: markers.gone,
        heroes: heroes.set,
        goneHeroes: heroes.gone,
        notes: notes.set,
        goneNotes: notes.gone,
        reveals: reveals.length ? reveals : undefined,
    };

    return Object.values(patch).some((part) => part !== undefined)
        ? patch
        : null;
}
