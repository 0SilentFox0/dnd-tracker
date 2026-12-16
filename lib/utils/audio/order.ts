import { type CategorizedTrack, trackCategoryOf } from './playlist-groups';

export function moveTrack(ids: string[], index: number, dir: -1 | 1): string[] {
    const to = index + dir;

    if (index < 0 || to < 0 || to >= ids.length) return ids;

    const next = [...ids];

    [next[index], next[to]] = [next[to], next[index]];

    return next;
}

export function moveTrackInGroup(
    tracks: (CategorizedTrack & { id: string })[],
    id: string,
    dir: -1 | 1
): string[] | null {
    const ids = tracks.map((t) => t.id);

    const from = ids.indexOf(id);

    if (from < 0) return null;

    const group = trackCategoryOf(tracks[from]);

    for (let to = from + dir; to >= 0 && to < tracks.length; to += dir) {
        if (trackCategoryOf(tracks[to]) === group) {
            [ids[from], ids[to]] = [ids[to], ids[from]];

            return ids;
        }
    }

    return null;
}
