// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useRailGroups } from '../useRailGroups';

import { UNGROUPED_KEY } from '@/lib/constants/content/ungrouped';

interface Item {
    id: string;
    g?: string | null;
}

const keyOf = (i: Item) => i.g;

const items: Item[] = [
    { id: '1', g: 'b' },
    { id: '2', g: 'a' },
    { id: '3' },
    { id: '4', g: 'z' },
    { id: '5', g: 'y' },
];

const names = (r: { current: { groups: { name: string }[] } }) =>
    r.current.groups.map((g) => g.name);

describe('useRailGroups', () => {
    it('sorts alphabetically without order and puts ungrouped last', () => {
        const { result } = renderHook(() => useRailGroups(items, keyOf));

        expect(names(result)).toEqual(['a', 'b', 'y', 'z', UNGROUPED_KEY]);
    });

    it('ranks by order, unknown keys after ranked ones alphabetically', () => {
        const { result } = renderHook(() =>
            useRailGroups(items, keyOf, ['z', 'b'])
        );

        expect(names(result)).toEqual(['z', 'b', 'a', 'y', UNGROUPED_KEY]);
    });

    it('filters visible by selected group', () => {
        const { result } = renderHook(() => useRailGroups(items, keyOf));

        act(() => result.current.rail.select('b'));

        expect(result.current.visible.map((i) => i.id)).toEqual(['1']);
    });

    it('resets selection when the group disappears and does not restore it', () => {
        const { result, rerender } = renderHook(
            ({ list }) => useRailGroups(list, keyOf),
            { initialProps: { list: items } }
        );

        act(() => result.current.rail.select('b'));

        rerender({ list: items.filter((i) => i.g !== 'b') });

        expect(result.current.rail.selected).toBeNull();
        expect(result.current.visible).toHaveLength(4);

        rerender({ list: items });

        expect(result.current.rail.selected).toBeNull();
        expect(result.current.visible).toHaveLength(5);
    });
});
