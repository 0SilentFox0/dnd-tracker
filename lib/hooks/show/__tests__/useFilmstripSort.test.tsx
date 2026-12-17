// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useFilmstripSort } from '../useFilmstripSort';

const slides = ['a', 'b', 'c'].map((id) => ({ id, imageUrl: `${id}.webp` }));

const setup = () => {
    const dispatch = vi.fn();

    const select = vi.fn();

    const { result } = renderHook(() =>
        useFilmstripSort({ slides, dispatch, select })
    );

    return { result, dispatch, select };
};

const end = (activeId: string, overId: string | null) =>
    ({
        active: { id: activeId },
        over: overId ? { id: overId } : null,
    }) as never;

describe('useFilmstripSort', () => {
    it('maps drop target to a moveTo index and keeps the dragged slide selected', () => {
        const { result, dispatch, select } = setup();

        result.current.onDragEnd(end('a', 'c'));

        expect(dispatch).toHaveBeenCalledWith({
            type: 'moveTo',
            id: 'a',
            index: 2,
        });
        expect(select).toHaveBeenCalledWith('a');
    });

    it('is a no-op without a target, on the same id or on an unknown id', () => {
        const { result, dispatch, select } = setup();

        result.current.onDragEnd(end('a', null));
        result.current.onDragEnd(end('a', 'a'));
        result.current.onDragEnd(end('a', 'zzz'));

        expect(dispatch).not.toHaveBeenCalled();
        expect(select).not.toHaveBeenCalled();
    });

    it('announces positions', () => {
        const { result } = setup();

        const text = result.current.accessibility.announcements.onDragOver?.({
            active: { id: 'a' },
            over: { id: 'b' },
        } as never);

        expect(text).toContain('showEditor.workspace.sort.moved');
    });
});
