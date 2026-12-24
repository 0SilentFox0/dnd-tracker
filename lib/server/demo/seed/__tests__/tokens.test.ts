import { describe, expect, it } from 'vitest';

import { demoIds } from '../ids';
import { demoIdOf, resolveTokens } from '../tokens';

const to = {
    demo: (path: string) => `D(${path})`,
    srd: (table: string, name: string) => `S(${table},${name})`,
};

describe('resolveTokens', () => {
    it('replaces whole strings at any depth and keeps the rest', () =>
        expect(
            resolveTokens(
                {
                    id: 'demo:pages.scene',
                    unit: ['srd:units.Giant Wolf Spider'],
                    nested: { text: 'see demo:pages.scene', n: 1, none: null },
                    raw: 'demo-row-rest',
                },
                to
            )
        ).toEqual({
            id: 'D(pages.scene)',
            unit: ['S(units,Giant Wolf Spider)'],
            nested: { text: 'see demo:pages.scene', n: 1, none: null },
            raw: 'demo-row-rest',
        }));
});

describe('demoIdOf', () => {
    const ids = demoIds('c1');

    it('walks the id table', () => {
        expect(demoIdOf(ids, 'markers.village')).toBe(ids.markers.village);
        expect(demoIdOf(ids, 'deck')).toBe(ids.deck);
    });

    it.each(['markers', 'markers.nowhere', 'deck.x', 'constructor'])(
        'throws for %s',
        (path) => expect(() => demoIdOf(ids, path)).toThrow(path)
    );
});
