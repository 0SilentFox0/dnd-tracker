// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useShowEphemeral } from '../useShowEphemeral';

import type { LiveStroke, ShowEphemeral } from '@/types/media/show-layers';

const ink = (
    over: Partial<Extract<ShowEphemeral, { type: 'ink' }>> = {}
): ShowEphemeral => ({
    type: 'ink',
    slideId: 'slide-aaaa',
    strokeId: 'stroke1',
    i: 0,
    mode: 'laser',
    color: 'ember',
    width: 'm',
    pts: [0.1, 0.1, 0.2, 0.2],
    ...over,
});

const stored = (id: string): LiveStroke => ({
    id,
    color: 'gold',
    width: 'm',
    pts: [0, 0, 1, 1],
});

describe('useShowEphemeral', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('laser згасає за 1500 мс', () => {
        const { result } = renderHook(() =>
            useShowEphemeral('slide-aaaa', undefined)
        );

        act(() => result.current.receive(ink()));
        expect(result.current.store.getSnapshot().strokes).toHaveLength(1);

        act(() => void vi.advanceTimersByTime(1500));
        expect(result.current.store.getSnapshot().strokes).toHaveLength(0);
    });

    it('чужий slideId відкидається', () => {
        const { result } = renderHook(() =>
            useShowEphemeral('slide-aaaa', undefined)
        );

        act(() => result.current.receive(ink({ slideId: 'slide-bbbb' })));
        act(() =>
            result.current.receive({
                type: 'strike',
                slideId: 'slide-bbbb',
                layerId: 'layer1',
            })
        );
        expect(result.current.store.getSnapshot().strokes).toHaveLength(0);
        expect(result.current.store.getSnapshot().strike).toBeNull();
    });

    it('власне ехо ігнорується', () => {
        const { result } = renderHook(() =>
            useShowEphemeral('slide-aaaa', undefined)
        );

        const own = ink() as Extract<ShowEphemeral, { type: 'ink' }>;

        act(() => result.current.local(own));
        act(() => result.current.receive({ ...own, i: 1 }));
        expect(result.current.store.getSnapshot().strokes[0].chunks).toHaveLength(1);
    });

    it('a late chunk of an already stored stroke is ignored', () => {
        const { result } = renderHook(() =>
            useShowEphemeral('slide-aaaa', [stored('m1')])
        );

        act(() => result.current.receive(ink({ strokeId: 'm1', mode: 'marker' })));
        expect(result.current.store.getSnapshot().strokes).toHaveLength(0);
    });

    it('збережений штрих з тим самим id прибирає ефемерний; inkClear скидає маркери', () => {
        const { result, rerender } = renderHook(
            ({ s }: { s?: LiveStroke[] }) => useShowEphemeral('slide-aaaa', s),
            { initialProps: { s: undefined as LiveStroke[] | undefined } }
        );

        act(() => {
            result.current.receive(ink({ strokeId: 'm1', mode: 'marker' }));
            result.current.receive(ink({ strokeId: 'm2', mode: 'marker' }));
        });

        rerender({ s: [stored('m1')] });
        expect(result.current.store.getSnapshot().strokes.map((s) => s.id)).toEqual(['m2']);

        rerender({ s: [] });
        expect(result.current.store.getSnapshot().strokes).toHaveLength(0);
    });

    it('зміна слайда скидає; strike рахується лише для видимого', () => {
        const { result, rerender } = renderHook(
            ({ id }) => useShowEphemeral(id, undefined),
            { initialProps: { id: 'slide-aaaa' } }
        );

        const strike = (slideId: string): ShowEphemeral => ({
            type: 'strike',
            slideId,
            layerId: 'layer1',
        });

        act(() => {
            result.current.receive(ink());
            result.current.receive(strike('slide-aaaa'));
            result.current.receive(strike('slide-aaaa'));
        });
        expect(result.current.store.getSnapshot().strike?.n).toBe(2);

        rerender({ id: 'slide-bbbb' });
        expect(result.current.store.getSnapshot().strokes).toHaveLength(0);
        expect(result.current.store.getSnapshot().strike).toBeNull();
    });
});
