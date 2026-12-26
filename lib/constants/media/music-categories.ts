import keywords from '@/lib/constants/media/music-category-keywords.json';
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

const KEYWORDS = Object.entries(keywords) as [MusicIconKey, string[]][];

export function trackCategoryIconKey(name: string): MusicIconKey {
    if (name === BATTLE_TRACK_GROUP) return 'combat';

    if (name === OTHER_TRACK_GROUP) return 'note';

    const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

    for (const [key, prefixes] of KEYWORDS)
        if (words.some((w) => prefixes.some((p) => w.startsWith(p))))
            return key;

    return 'note';
}
