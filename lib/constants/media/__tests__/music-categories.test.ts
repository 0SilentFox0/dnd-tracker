import { describe, expect, it } from 'vitest';

import { trackCategoryIconKey } from '../music-categories';

import {
    BATTLE_TRACK_GROUP,
    OTHER_TRACK_GROUP,
} from '@/lib/utils/audio/playlist-groups';

describe('trackCategoryIconKey', () => {
    it.each([
        ['Бій', 'combat'],
        ['Epic Battle', 'combat'],
        ['Boss fight', 'boss'],
        ['Подорож', 'travel'],
        ['Таверна', 'town'],
        ['Dungeon', 'dungeon'],
        ['Ambient', 'ambient'],
        ['Camp rest', 'rest'],
        ['Відпочинок', 'rest'],
        ['Something else', 'note'],
    ])('%s -> %s', (name, key) => {
        expect(trackCategoryIconKey(name)).toBe(key);
    });

    it('reserved groups map to fixed icons', () => {
        expect(trackCategoryIconKey(BATTLE_TRACK_GROUP)).toBe('combat');
        expect(trackCategoryIconKey(OTHER_TRACK_GROUP)).toBe('note');
    });
});
