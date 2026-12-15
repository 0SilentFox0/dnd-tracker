// @vitest-environment happy-dom
import type { KeyboardEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { usePlacementInput } from '../usePlacementInput';

const placement = {
    selected: 'a',
    select: vi.fn(),
    place: vi.fn(),
    positions: {},
    slots: [],
} as unknown as Parameters<typeof usePlacementInput>[0]['placement'];

const map = { cols: 6, rows: 6 };

function key(
    key: string,
    target: Element,
    currentTarget: Element
): KeyboardEvent {
    return {
        key,
        target,
        currentTarget,
        preventDefault: vi.fn(),
    } as unknown as KeyboardEvent;
}

describe('usePlacementInput keyboard', () => {
    it('moves the cursor with arrows while a token button inside the map has focus', () => {
        const { result } = renderHook(() =>
            usePlacementInput({ placement, map })
        );

        const wrapper = document.createElement('div');

        const token = document.createElement('button');

        wrapper.append(token);

        act(() => result.current.map.hover({ x: 3, y: 1 }));

        for (let i = 0; i < 3; i++)
            act(() =>
                result.current.wrapper.onKeyDown(
                    key('ArrowRight', token, wrapper)
                )
            );

        expect(result.current.cursor).toEqual({ x: 5, y: 1 });
    });

    it('leaves arrows alone inside editable controls', () => {
        const { result } = renderHook(() =>
            usePlacementInput({ placement, map })
        );

        const wrapper = document.createElement('div');

        const input = document.createElement('input');

        wrapper.append(input);

        const e = key('ArrowRight', input, wrapper);

        act(() => result.current.wrapper.onKeyDown(e));

        expect(e.preventDefault).not.toHaveBeenCalled();
    });

    it('does not place on Enter pressed on a nested button', () => {
        const place = vi.fn();

        const { result } = renderHook(() =>
            usePlacementInput({ placement: { ...placement, place }, map })
        );

        const wrapper = document.createElement('div');

        const token = document.createElement('button');

        wrapper.append(token);

        act(() =>
            result.current.wrapper.onKeyDown(key('Enter', token, wrapper))
        );

        expect(place).not.toHaveBeenCalled();
    });

    it('still moves with arrows and places on Enter when the wrapper itself has focus', () => {
        const place = vi.fn();

        const { result } = renderHook(() =>
            usePlacementInput({ placement: { ...placement, place }, map })
        );

        const wrapper = document.createElement('div');

        act(() => result.current.map.hover({ x: 1, y: 1 }));
        act(() =>
            result.current.wrapper.onKeyDown(key('ArrowDown', wrapper, wrapper))
        );
        act(() =>
            result.current.wrapper.onKeyDown(key('ArrowDown', wrapper, wrapper))
        );
        act(() =>
            result.current.wrapper.onKeyDown(key('Enter', wrapper, wrapper))
        );

        expect(place).toHaveBeenCalledWith({ x: 1, y: 2 });
    });
});
