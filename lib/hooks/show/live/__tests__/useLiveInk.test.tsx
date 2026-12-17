// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLiveInk } from '../useLiveInk';

const setup = (mode: 'laser' | 'marker' | null) => {
    const send = { chunk: vi.fn(), ink: vi.fn() };

    const local = vi.fn();

    const hook = renderHook(() =>
        useLiveInk({
            mode,
            color: 'azure',
            slideId: 'slide-aaaa',
            send,
            local,
        })
    );

    return { send, local, ...hook };
};

describe('useLiveInk', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('mode null — begin нічого не робить', () => {
        const { result, send } = setup(null);

        act(() => {
            result.current.begin([0.1, 0.1]);
            result.current.move([0.5, 0.5]);
            vi.advanceTimersByTime(400);
            result.current.end();
        });
        expect(send.chunk).not.toHaveBeenCalled();
    });

    it('a stroke is dropped when the mode becomes null', () => {
        const send = { chunk: vi.fn(), ink: vi.fn() };

        const { result, rerender } = renderHook(
            ({ mode }: { mode: 'marker' | null }) =>
                useLiveInk({
                    mode,
                    color: 'azure',
                    slideId: 'slide-aaaa',
                    send,
                    local: vi.fn(),
                }),
            { initialProps: { mode: 'marker' as 'marker' | null } }
        );

        act(() => {
            result.current.begin([0.1, 0.1]);
            result.current.move([0.5, 0.5]);
        });
        rerender({ mode: null });
        act(() => {
            vi.advanceTimersByTime(400);
            result.current.end();
        });
        expect(send.chunk).not.toHaveBeenCalled();
        expect(send.ink).not.toHaveBeenCalled();
    });

    it('3 рухи за 160 мс — один чанк, наступний починається з крапки неперервності', () => {
        const { result, send } = setup('laser');

        act(() => {
            result.current.begin([0.1, 0.1]);
            result.current.move([0.2, 0.2]);
            result.current.move([0.3, 0.3]);
            result.current.move([0.4, 0.4]);
            vi.advanceTimersByTime(160);
        });
        expect(send.chunk).toHaveBeenCalledTimes(1);
        expect(send.chunk.mock.calls[0][0]).toMatchObject({
            i: 0,
            mode: 'laser',
            color: 'ember',
            pts: [0.1, 0.1, 0.2, 0.2, 0.3, 0.3, 0.4, 0.4],
        });

        act(() => {
            result.current.move([0.5, 0.5]);
            vi.advanceTimersByTime(160);
        });
        expect(send.chunk.mock.calls[1][0].pts).toEqual([
            0.4, 0.4, 0.5, 0.5,
        ]);
    });

    it('100 точок за такт — чанк з 64', () => {
        const { result, send } = setup('laser');

        act(() => {
            result.current.begin([0, 0]);

            for (let k = 1; k < 100; k++)
                result.current.move([k / 100, (k % 2) / 10]);

            vi.advanceTimersByTime(160);
        });
        expect(send.chunk.mock.calls[0][0].pts).toHaveLength(128);
    });

    it('marker end шле один ink, laser — жодного', () => {
        const marker = setup('marker');

        act(() => {
            marker.result.current.begin([0.1, 0.1]);
            marker.result.current.move([0.5, 0.5]);
            marker.result.current.end();
        });
        expect(marker.send.ink).toHaveBeenCalledTimes(1);
        expect(marker.send.ink.mock.calls[0][0]).toMatchObject({
            color: 'azure',
            width: 'm',
            pts: [0.1, 0.1, 0.5, 0.5],
        });

        const laser = setup('laser');

        act(() => {
            laser.result.current.begin([0.1, 0.1]);
            laser.result.current.move([0.5, 0.5]);
            laser.result.current.end();
        });
        expect(laser.send.ink).not.toHaveBeenCalled();
    });
});
