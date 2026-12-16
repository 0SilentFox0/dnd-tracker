import {
    BATTLE_TITLE_KEYWORD,
    OTHER_TITLE_KEYWORD,
} from '@/lib/constants/track-title-conventions';
import { normalizeSearchText } from '@/lib/utils/common/text-search';
import type { TrackKind } from '@/types/audio';

export const TRACK_GROUP_SEPARATOR = ' - ';

export const OTHER_TRACK_GROUP = '__other';

export interface PlaylistFilter {
    query: string;
    group: string | null;
    kind: TrackKind | null;
}

export interface TrackGroup<T> {
    name: string;
    tracks: T[];
}

export const BATTLE_TRACK_GROUP = '__battle';

export interface CategorizedTrack {
    title: string;
    category?: string | null;
}

const BATTLE_TITLE = new RegExp(`^${BATTLE_TITLE_KEYWORD}(\\s|$)`, 'u');

const separatorAt = (title: string) => title.indexOf(TRACK_GROUP_SEPARATOR);

const isBattleTitle = (title: string) => {
    const at = separatorAt(title);

    return (
        at > 0 &&
        (BATTLE_TITLE.test(
            title.slice(at + TRACK_GROUP_SEPARATOR.length).trim()
        ) ||
            title.slice(0, at).trim() === BATTLE_TITLE_KEYWORD)
    );
};

export function trackGroupName(title: string): string {
    if (isBattleTitle(title)) return BATTLE_TRACK_GROUP;

    const at = separatorAt(title);

    const group = at > 0 ? title.slice(0, at).trim() : '';

    return !group || group === OTHER_TITLE_KEYWORD ? OTHER_TRACK_GROUP : group;
}

export function trackCategoryOf(track: CategorizedTrack): string {
    return track.category?.trim() || trackGroupName(track.title);
}

export function trackLabelOf(track: CategorizedTrack): string {
    return track.category?.trim()
        ? track.title
        : trackLabelInGroup(track.title);
}

export function trackGroupLabelKey(
    name: string
): 'music.groups.other' | 'music.groups.battle' | null {
    if (name === OTHER_TRACK_GROUP) return 'music.groups.other';

    return name === BATTLE_TRACK_GROUP ? 'music.groups.battle' : null;
}

export const trackGroupLabel = (
    t: (key: 'music.groups.other' | 'music.groups.battle') => string,
    name: string
): string => {
    const key = trackGroupLabelKey(name);

    return key ? t(key) : name;
};

export function trackLabelInGroup(title: string): string {
    const group = trackGroupName(title);

    if (group === OTHER_TRACK_GROUP || group === BATTLE_TRACK_GROUP)
        return title;

    return (
        title.slice(separatorAt(title) + TRACK_GROUP_SEPARATOR.length).trim() ||
        title
    );
}

export function listTrackGroups(tracks: CategorizedTrack[]): string[] {
    const names = [...new Set(tracks.map(trackCategoryOf))];

    return [
        ...names.filter((n) => n !== OTHER_TRACK_GROUP),
        ...names.filter((n) => n === OTHER_TRACK_GROUP),
    ];
}

export function filterTracks<T extends CategorizedTrack & { kind: TrackKind }>(
    tracks: T[],
    filter: PlaylistFilter
): T[] {
    const words = normalizeSearchText(filter.query).split(' ').filter(Boolean);

    return tracks.filter((t) => {
        if (filter.kind && t.kind !== filter.kind) return false;

        if (filter.group && trackCategoryOf(t) !== filter.group) return false;

        const title = normalizeSearchText(t.title);

        return words.every((w) => title.includes(w));
    });
}

export function groupTracks<T extends CategorizedTrack>(
    tracks: T[]
): TrackGroup<T>[] {
    const byName = new Map<string, T[]>();

    for (const t of tracks) {
        const name = trackCategoryOf(t);

        byName.set(name, [...(byName.get(name) ?? []), t]);
    }

    return listTrackGroups(tracks).map((name) => ({
        name,
        tracks: byName.get(name) ?? [],
    }));
}

export function splitTrackTitle(title: string): {
    group: string;
    name: string;
} {
    const at = separatorAt(title);

    if (at <= 0) return { group: '', name: title };

    return {
        group: title.slice(0, at).trim(),
        name: title.slice(at + TRACK_GROUP_SEPARATOR.length).trim(),
    };
}

export function joinTrackTitle(group: string, name: string): string {
    const g = group.trim();

    const n = name.trim();

    return g && g !== OTHER_TITLE_KEYWORD && g !== OTHER_TRACK_GROUP && n
        ? `${g}${TRACK_GROUP_SEPARATOR}${n}`
        : n;
}

export function listGroupPrefixes(tracks: CategorizedTrack[]): string[] {
    return [
        ...new Set(
            tracks
                .map(
                    (t) => t.category?.trim() || splitTrackTitle(t.title).group
                )
                .filter(Boolean)
        ),
    ];
}

/** Patch for dropping a track on a category; null when the move is not allowed. */
export function categoryDropPatch(
    track: CategorizedTrack,
    target: string
): { category: string | null; title?: string } | null {
    if (target === BATTLE_TRACK_GROUP || trackCategoryOf(track) === BATTLE_TRACK_GROUP)
        return null;

    const category = target === OTHER_TRACK_GROUP ? null : target;

    const label = trackLabelOf(track);

    return label === track.title ? { category } : { category, title: label };
}
