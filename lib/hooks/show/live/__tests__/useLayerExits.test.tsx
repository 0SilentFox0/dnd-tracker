// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLayerExits } from '../useLayerExits';

import type { SlideLayer } from '@/types/media/show-layers';

const image: SlideLayer = {
    id: 'i1',
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: '/x.png' },
    box: { x: 0, y: 0, w: 0.5, h: 0.5 },
    appear: 'none',
};

const reveal: SlideLayer = {
    id: 'r1',
    type: 'reveal',
    start: 'auto',
    cover: 'dark',
    zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
};

const drawing: SlideLayer = {
    id: 'd1',
    type: 'drawing',
    start: 'auto',
    shapes: [],
};

const setup = (initial: SlideLayer[], key = 's1', enabled = true) =>
    renderHook(
        (p: { layers: SlideLayer[]; key: string; enabled: boolean }) =>
            useLayerExits(p.layers, { key: p.key, enabled: p.enabled }),
        { initialProps: { layers: initial, key, enabled } }
    );

describe('useLayerExits', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('an image stays 300 ms, a reveal 600 ms', () => {
        const { result, rerender } = setup([image, reveal]);

        rerender({ layers: [], key: 's1', enabled: true });
        expect(result.current.layers.map((l) => l.id)).toEqual(['i1', 'r1']);
        expect([...result.current.exiting].sort()).toEqual(['i1', 'r1']);

        act(() => void vi.advanceTimersByTime(300));
        expect(result.current.layers.map((l) => l.id)).toEqual(['r1']);

        act(() => void vi.advanceTimersByTime(300));
        expect(result.current.layers).toEqual([]);
        expect(result.current.exiting.size).toBe(0);
    });

    it('a drawing disappears at once', () => {
        const { result, rerender } = setup([drawing]);

        rerender({ layers: [], key: 's1', enabled: true });
        expect(result.current.layers).toEqual([]);
    });

    it('re-adding cancels the exit', () => {
        const { result, rerender } = setup([image]);

        rerender({ layers: [], key: 's1', enabled: true });
        rerender({ layers: [image], key: 's1', enabled: true });
        expect(result.current.exiting.size).toBe(0);
        expect(result.current.layers).toHaveLength(1);

        act(() => void vi.advanceTimersByTime(500));
        expect(result.current.layers).toHaveLength(1);
    });

    it('a key change clears everything at once', () => {
        const { result, rerender } = setup([image]);

        rerender({ layers: [], key: 's1', enabled: true });
        rerender({ layers: [], key: 's2', enabled: true });
        expect(result.current.layers).toEqual([]);
    });

    it('a different slide never keeps ghosts', () => {
        const { result, rerender } = setup([image]);

        rerender({ layers: [], key: 's2', enabled: true });
        expect(result.current.layers).toEqual([]);
    });

    it('disabled never keeps', () => {
        const { result, rerender } = setup([image], 's1', false);

        rerender({ layers: [], key: 's1', enabled: false });
        expect(result.current.layers).toEqual([]);
    });
});
