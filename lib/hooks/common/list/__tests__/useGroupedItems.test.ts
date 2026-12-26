// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useGroupedItems } from '../useGroupedItems';

const ITEMS = [
    { id: 1, group: 'a' },
    { id: 2, group: 'b' },
    { id: 3, group: 'b' },
];

const ORDER = ['a', 'b', 'c'] as const;

const run = (selected: number, searching = false, items = ITEMS) =>
    renderHook(() =>
        useGroupedItems({
            items,
            order: ORDER,
            groupOf: (item) => item.group as 'a' | 'b',
            isSelected: (item) => item.id === selected,
            searching,
        })
    );

describe('useGroupedItems', () => {
    it('skips empty groups and keeps the declared order', () => {
        expect(run(0).result.current.map((s) => s.id)).toEqual(['a', 'b']);
    });

    it('opens only the selected group', () => {
        const { result } = run(3);

        expect(result.current.map((s) => s.open)).toEqual([false, true]);
    });

    it('opens the first group when nothing is selected', () => {
        expect(run(0).result.current.map((s) => s.open)).toEqual([true, false]);
    });

    it('toggles a group by hand', () => {
        const { result } = run(1);

        act(() => result.current[1].onOpenChange(true));

        expect(result.current.map((s) => s.open)).toEqual([true, true]);
    });

    it('opens all groups with matches while searching', () => {
        const { result } = run(1, true, ITEMS.slice(1));

        expect(result.current.map((s) => [s.id, s.open])).toEqual([['b', true]]);
    });
});
