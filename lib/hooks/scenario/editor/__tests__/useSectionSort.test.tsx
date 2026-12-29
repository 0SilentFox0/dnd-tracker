// @vitest-environment happy-dom
import { DndContext } from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSectionSort } from '@/lib/hooks/scenario';
import { moveSectionTo } from '@/lib/utils/scenario/structure';
import type { ScenarioContent } from '@/types/campaign/scenario';

afterEach(cleanup);

const texts = (key: string) => key;

const drop = (active: string, over: string | null) =>
    ({ active: { id: active }, over: over ? { id: over } : null }) as never;

function Item({ id }: { id: string }) {
    const { listeners, setNodeRef, isDragging } = useSortable({ id });

    return (
        <button ref={setNodeRef} {...listeners} data-dragging={isDragging}>
            {id}
        </button>
    );
}

function List() {
    const sort = useSectionSort(['a', 'b'], () => {}, texts);

    return (
        <DndContext sensors={sort.sensors}>
            <SortableContext items={['a', 'b']}>
                <Item id="a" />
                <Item id="b" />
            </SortableContext>
        </DndContext>
    );
}

describe('section sorting', () => {
    it('a long press with a finger picks the section up', async () => {
        vi.useFakeTimers();
        render(<List />);

        const item = screen.getByText('a');

        const touch = { touches: [{ clientX: 0, clientY: 0 }] };

        // a finger fires pointerdown first: a PointerSensor would claim the gesture
        fireEvent.pointerDown(item, { isPrimary: true, button: 0 });
        fireEvent.touchStart(item, touch);
        await act(async () => vi.advanceTimersByTimeAsync(200));

        expect(item.getAttribute('data-dragging')).toBe('true');

        fireEvent.touchEnd(item);
        // dnd-kit drops its document click blocker on a 50 ms timer
        await act(async () => vi.advanceTimersByTimeAsync(50));
        vi.useRealTimers();
    });

    it('a drop moves the section to the position it was dropped on', () => {
        const move = vi.fn();

        const { result } = renderHook(() =>
            useSectionSort(['a', 'b', 'c'], move, texts)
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
