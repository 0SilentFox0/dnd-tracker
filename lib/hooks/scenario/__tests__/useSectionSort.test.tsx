// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSectionSort } from '@/lib/hooks/scenario';
import { moveSectionTo } from '@/lib/utils/scenario/structure';
import type { ScenarioContent } from '@/types/scenario';

afterEach(cleanup);

const drop = (active: string, over: string | null) =>
    ({ active: { id: active }, over: over ? { id: over } : null }) as never;

describe('section sorting', () => {
    it('a drop moves the section to the position it was dropped on', () => {
        const move = vi.fn();

        const { result } = renderHook(() =>
            useSectionSort(['a', 'b', 'c'], move)
        );

        result.current.onDragEnd(drop('a', 'c'));
        result.current.onDragEnd(drop('a', 'a'));
        result.current.onDragEnd(drop('a', null));

        expect(move.mock.calls).toEqual([['a', 2]]);
    });

    it('moveSectionTo reorders, clamps and ignores no-ops', () => {
        const content = {
            legend: [],
            sections: ['a', 'b', 'c'].map((id) => ({ id })),
        } as unknown as ScenarioContent;

        const ids = (c: ScenarioContent) => c.sections.map((s) => s.id);

        expect(ids(moveSectionTo(content, 'c', 0))).toEqual(['c', 'a', 'b']);
        expect(ids(moveSectionTo(content, 'a', 99))).toEqual(['b', 'c', 'a']);
        expect(moveSectionTo(content, 'a', -1)).toBe(content);
        expect(moveSectionTo(content, 'x', 1)).toBe(content);
    });
});
