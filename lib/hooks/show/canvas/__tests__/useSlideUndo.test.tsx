// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSlideUndo } from '../useSlideUndo';

import type { Slide } from '@/types/show';

const slide = (id: string, caption: string): Slide => ({
    id,
    imageUrl: '/a.png',
    caption,
});

function setup(initial: Slide) {
    const dispatch = vi.fn();

    return {
        dispatch,
        ...renderHook(
            ({ s, epoch }) => useSlideUndo({ dispatch, epoch }, s),
            { initialProps: { s: initial, epoch: 0 } }
        ),
    };
}

const rename = { type: 'rename', title: 'x' } as const;

describe('useSlideUndo', () => {
    it('run pushes one snapshot for several actions', () => {
        const { result, dispatch } = setup(slide('s1', 'a'));

        act(() => result.current.run(rename, rename, rename));

        expect(dispatch).toHaveBeenCalledTimes(3);
        expect(result.current.canUndo).toBe(true);

        act(() => result.current.undo());

        expect(result.current.canUndo).toBe(false);
    });

    it('undo dispatches replace with the previous slide and redo restores it', () => {
        const { result, dispatch, rerender } = setup(slide('s1', 'a'));

        act(() => result.current.run(rename));
        rerender({ s: slide('s1', 'b'), epoch: 0 });
        dispatch.mockClear();

        act(() => result.current.undo());

        expect(dispatch).toHaveBeenCalledWith({
            type: 'replace',
            slide: slide('s1', 'a'),
        });
        expect(result.current.canRedo).toBe(true);

        rerender({ s: slide('s1', 'a'), epoch: 0 });
        dispatch.mockClear();
        act(() => result.current.redo());

        expect(dispatch).toHaveBeenCalledWith({
            type: 'replace',
            slide: slide('s1', 'b'),
        });
    });

    it('does nothing without actions', () => {
        const { result, dispatch } = setup(slide('s1', 'a'));

        act(() => result.current.run());

        expect(dispatch).not.toHaveBeenCalled();
        expect(result.current.canUndo).toBe(false);
    });

    it('clears on slide change and on epoch bump, not on a content change', () => {
        const { result, rerender } = setup(slide('s1', 'a'));

        act(() => result.current.run(rename));
        rerender({ s: slide('s1', 'saved'), epoch: 0 });
        expect(result.current.canUndo).toBe(true);

        rerender({ s: slide('s1', 'saved'), epoch: 1 });
        expect(result.current.canUndo).toBe(false);

        act(() => result.current.run(rename));
        expect(result.current.canUndo).toBe(true);

        rerender({ s: slide('s2', 'x'), epoch: 1 });
        expect(result.current.canUndo).toBe(false);
    });
});
