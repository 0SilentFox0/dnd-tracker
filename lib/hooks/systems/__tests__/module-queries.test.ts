import { describe, expect, it } from 'vitest';

import { moduleQueryKeys } from '../module-queries';

describe('moduleQueryKeys', () => {
    it('a race change makes the skill trees stale', () => {
        expect(moduleQueryKeys('races', 'c1')).toEqual([['skill-trees', 'c1']]);
    });

    it('a character change makes the progression stale, of one hero or of all', () => {
        expect(moduleQueryKeys('characters', 'c1')).toEqual([
            ['character-progression', 'c1'],
        ]);
        expect(moduleQueryKeys('characters', 'c1', 'ch1')).toEqual([
            ['character-progression', 'c1', 'ch1'],
        ]);
    });

    it('a domain no module follows has no keys', () => {
        expect(moduleQueryKeys('tracks', 'c1')).toEqual([]);
    });
});
