// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { COLLAPSE_ABOVE } from '@/lib/constants/list-collapse';
import { useGroupOpen } from '@/lib/hooks/common/list/useGroupOpen';

const keys = ['a', 'b', 'c'];

const big = COLLAPSE_ABOVE + 1;

const setup = (over: Partial<Parameters<typeof useGroupOpen>[0]> = {}) =>
    renderHook(() =>
        useGroupOpen({ keys, total: big, searching: false, selected: null, ...over })
    );

describe('useGroupOpen', () => {
    it('keeps everything open and not collapsible for a small list', () => {
        const { result } = setup({ total: COLLAPSE_ABOVE });

        expect(keys.every(result.current.isOpen)).toBe(true);
        expect(result.current.toggleOf('a')).toBeUndefined();
    });

    it('opens only the first group of a big list and toggles others', () => {
        const { result } = setup();

        expect(result.current.isOpen('a')).toBe(true);
        expect(result.current.isOpen('b')).toBe(false);

        act(() => result.current.toggleOf('b')?.());

        expect(result.current.isOpen('b')).toBe(true);

        act(() => result.current.toggleOf('b')?.());

        expect(result.current.isOpen('b')).toBe(false);
    });

    it('opens everything while searching', () => {
        const { result } = setup({ searching: true });

        expect(keys.every(result.current.isOpen)).toBe(true);
        expect(result.current.toggleOf('b')).toBeUndefined();
    });

    it('keeps the selected group open without a toggle', () => {
        const { result } = setup({ selected: 'c' });

        expect(result.current.isOpen('c')).toBe(true);
        expect(result.current.toggleOf('c')).toBeUndefined();
        expect(result.current.toggleOf('b')).toBeTypeOf('function');
    });
});
