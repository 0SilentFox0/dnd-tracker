// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainRender } from '../useTerrainRender';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const stub = vi.hoisted(() => ({
    setScene: vi.fn(),
    setSettlementLabels: vi.fn(),
    uploadMasks: vi.fn(),
    hasMasks: vi.fn(() => false),
    setStamps: vi.fn(),
    draw: vi.fn(),
    settle: vi.fn(),
    settleAsync: vi.fn((onReady: () => void) => onReady()),
    animated: false,
    dispose: vi.fn(),
}));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: () => stub }));

vi.mock('@/lib/utils/common/image-decode', () => ({ loadImage: () => Promise.reject(new Error('no network')) }));

const scene = emptyWorldScene({ w: 100, h: 100 }, 'color', 1);

describe('useTerrainRender redraw', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('requestAnimationFrame', () => 1);
    });

    const setup = () => {
        const masks = createMaskSet(4, 4, 1);

        const canvas = document.createElement('canvas');

        return renderHook(() => useTerrainRender({ current: canvas }, masks));
    };

    it('syncScene uploads the masks once and then only settles for scene-only edits', async () => {
        const { result } = setup();

        await act(async () => {
            result.current.syncScene(scene);
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(stub.uploadMasks).toHaveBeenCalledTimes(1);

        stub.hasMasks.mockReturnValue(true);

        await act(async () => {
            result.current.syncScene({ ...scene, labels: [] });
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(stub.uploadMasks).toHaveBeenCalledTimes(1);
        expect(stub.settleAsync).toHaveBeenCalledTimes(2);
    });

    it('redraw always uploads (mask edits, undo)', () => {
        const { result } = setup();

        stub.hasMasks.mockReturnValue(true);
        act(() => result.current.redraw(scene, { x0: 0, y0: 0, x1: 2, y1: 2 }, false));
        act(() => result.current.redraw(scene, undefined, false));
        expect(stub.uploadMasks).toHaveBeenCalledTimes(2);
    });
});
