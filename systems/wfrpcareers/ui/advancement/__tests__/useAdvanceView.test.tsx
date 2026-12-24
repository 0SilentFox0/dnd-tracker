// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    useAdvanceView,
    type ViewRow,
} from '@/systems/wfrpcareers/ui/advancement/useAdvanceView';

const row = (over: Partial<ViewRow> = {}): ViewRow => ({
    texts: ['Athletics'],
    cost: 10,
    bought: false,
    ...over,
});

describe('useAdvanceView', () => {
    it('keeps everything by default and is not narrowed', () => {
        const { result } = renderHook(() => useAdvanceView());

        expect(result.current.keep(row(), 0)).toBe(true);
        expect(result.current.isNarrowed).toBe(false);
    });

    it('affordable hides rows above the XP balance and at the limit', () => {
        const { result } = renderHook(() => useAdvanceView());

        act(() => result.current.setFilter('affordable'));

        expect(result.current.keep(row({ cost: 10 }), 10)).toBe(true);
        expect(result.current.keep(row({ cost: 20 }), 10)).toBe(false);
        expect(result.current.keep(row({ cost: null }), 10)).toBe(false);
        expect(result.current.isNarrowed).toBe(true);
    });

    it('inCareer drops out-of-career rows, bought keeps advanced ones', () => {
        const { result } = renderHook(() => useAdvanceView());

        act(() => result.current.setFilter('inCareer'));
        expect(result.current.keep(row({ outOfCareer: 2 }), 99)).toBe(false);
        expect(result.current.keep(row(), 99)).toBe(true);

        act(() => result.current.setFilter('bought'));
        expect(result.current.keep(row({ bought: true }), 99)).toBe(true);
        expect(result.current.keep(row(), 99)).toBe(false);
    });
});
