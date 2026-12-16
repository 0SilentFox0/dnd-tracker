import {
    BATTLE_TRACK_GROUP,
    OTHER_TRACK_GROUP,
} from '@/lib/utils/audio/playlist-groups';

export type MusicIconKey =
    | 'combat'
    | 'travel'
    | 'town'
    | 'dungeon'
    | 'ambient'
    | 'boss'
    | 'rest'
    | 'note';

const KEYWORDS: [MusicIconKey, string[]][] = [
    ['boss', ['бос', 'boss']],
    ['combat', ['бій', 'бою', 'битв', 'battle', 'combat', 'fight', 'war']],
    ['travel', ['подорож', 'дорог', 'шлях', 'travel', 'road', 'journey']],
    ['town', ['міст', 'таверн', 'сел', 'town', 'tavern', 'city', 'village']],
    ['dungeon', ['підземел', 'печер', 'dungeon', 'cave', 'crypt']],
    ['ambient', ['амбіє', 'ембіє', 'ambient', 'природ', 'ліс', 'nature', 'forest']],
    ['rest', ['відпочин', 'спокі', 'rest', 'camp', 'calm', 'peace']],
];

export function trackCategoryIconKey(name: string): MusicIconKey {
    if (name === BATTLE_TRACK_GROUP) return 'combat';

    if (name === OTHER_TRACK_GROUP) return 'note';

    const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

    for (const [key, prefixes] of KEYWORDS)
        if (words.some((w) => prefixes.some((p) => w.startsWith(p))))
            return key;

    return 'note';
}
