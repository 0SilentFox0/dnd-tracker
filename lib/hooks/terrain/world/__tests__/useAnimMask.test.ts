// @vitest-environment happy-dom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loadImage = vi.hoisted(() => vi.fn(async (src: string) => ({ src })));

vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage }));

import { useAnimMask } from '../useAnimMask';

const mask = { rgba: new Uint8ClampedArray([200, 200, 200, 255, 0, 0, 0, 255]), w: 2, h: 1 };

describe('useAnimMask', () => {
    const put = vi.fn();

    beforeEach(() => {
        put.mockClear();
        loadImage.mockClear();
        vi.stubGlobal('ImageData', class {
            constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {}
        });
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ putImageData: put } as never);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('moves the coverage from red into alpha and loads only the texture: the mask of another host cannot be read from an <img>', async () => {
        const { result } = renderHook(() => useAnimMask(mask, '/water.webp'));

        await waitFor(() => expect(result.current).not.toBeNull());

        expect(Array.from(put.mock.calls[0][0].data)).toEqual([255, 255, 255, 200, 255, 255, 255, 0]);
        expect(result.current?.texture).toEqual({ src: '/water.webp' });
        expect(loadImage.mock.calls).toEqual([['/water.webp']]);
        expect(mask.rgba[0]).toBe(200);
    });

    it('gives nothing without a 2d context', async () => {
        vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);

        const { result } = renderHook(() => useAnimMask(mask, '/water.webp'));

        await waitFor(() => expect(loadImage).toHaveBeenCalled());

        expect(result.current).toBeNull();
    });
});
