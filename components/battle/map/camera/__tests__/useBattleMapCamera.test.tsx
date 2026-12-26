// @vitest-environment happy-dom
import type { PointerEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useBattleMapCamera } from '../useBattleMapCamera';

vi.mock('@/lib/hooks/common/device/useReducedMotion', () => ({ useReducedMotion: () => true }));

const rect = { left: 0, top: 0, width: 400, height: 300 };

const containerRef = { current: Object.assign(document.createElement('div'), { getBoundingClientRect: () => rect }) };

const mapFrame = {
    frame: { avail: { width: 400, height: 300 }, content: { width: 400, height: 300 }, bounds: { min: 1, max: 3 } },
    cameraMode: false,
    cameraPans: true,
    scrolls: false,
    win: { x: 0, y: 0, cols: 8, rows: 6 },
    pxPerUnit: 1,
    renderedFit: { rotated: false },
} as unknown as Parameters<typeof useBattleMapCamera>[0]['mapFrame'];

const pointer = (clientX: number) =>
    ({ pointerId: 1, clientX, clientY: 150, currentTarget: { getBoundingClientRect: () => rect } }) as unknown as PointerEvent<Element>;

const params = (currentId: string) => ({
    mapFrame,
    drawing: false,
    modeTools: null,
    containerRef,
    view: { currentId } as Parameters<typeof useBattleMapCamera>[0]['view'],
    participants: [],
    drawn: [],
    grid: 'square' as const,
    phone: false,
    locked: false,
});

describe('useBattleMapCamera: a whole map dragged aside', () => {
    it('keeps the way back after the turn passes', async () => {
        const hook = renderHook((id: string) => useBattleMapCamera(params(id)), { initialProps: 'a' });

        await act(() => new Promise((r) => setTimeout(r, 50)));
        expect(hook.result.current.canRecenter).toBe(false);

        act(() => {
            const { bind } = hook.result.current.camera;

            bind.onPointerDown(pointer(100));
            bind.onPointerMove(pointer(120));
            bind.onPointerMove(pointer(220));
        });
        hook.rerender('b');

        expect(hook.result.current.offset.x).not.toBe(0);
        expect(hook.result.current.canRecenter).toBe(true);

        act(() => hook.result.current.camera.recenter());

        expect(hook.result.current.canRecenter).toBe(false);
    });
});
