import { describe, expect, it } from 'vitest';

import { diffViews } from '../view-diff';

import type { WorldView } from '@/types/campaign/world';

const view = (over: object = {}) =>
    ({
        map: { id: 'm', name: 'Map' },
        fog: true,
        maps: [{ id: 'm' }],
        layers: [],
        markers: [{ id: 'a', x: 0 }],
        heroes: [{ id: 'h', x: 0 }],
        notes: [],
        reveals: [{ t: 'p', x: 0, y: 0 }],
        ...over,
    }) as unknown as WorldView;

describe('diffViews', () => {
    it('the same view has no difference', () => {
        expect(diffViews(view(), view())).toBeNull();
    });

    it('lists what is new, edited and gone', () => {
        expect(
            diffViews(
                view(),
                view({
                    markers: [{ id: 'a', x: 1 }, { id: 'b' }],
                    heroes: [],
                    reveals: [
                        { t: 'p', x: 0, y: 0 },
                        { t: 'p', x: 1, y: 1 },
                    ],
                })
            )
        ).toEqual({
            markers: [{ id: 'a', x: 1 }, { id: 'b' }],
            goneHeroes: ['h'],
            reveals: [{ t: 'p', x: 1, y: 1 }],
        });
    });

    it.each([
        { map: { id: 'm', name: 'New' } },
        { fog: false },
        { maps: [] },
        { layers: [{ id: 'l' }] },
    ])('a change of the map itself is a reload: %o', (over) => {
        expect(diffViews(view(), view(over))).toBe('reload');
    });
});
