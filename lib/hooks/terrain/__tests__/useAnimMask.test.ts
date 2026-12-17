// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { maskToAlpha } from '../useAnimMask';

describe('maskToAlpha', () => {
    it('moves the coverage from RGB into alpha', () => {
        const pixels = new Uint8ClampedArray([200, 200, 200, 255, 0, 0, 0, 255]);

        const ctx = {
            drawImage: vi.fn(),
            getImageData: () => ({ data: pixels }),
            putImageData: vi.fn(),
        };

        const canvas = { width: 0, height: 0, getContext: () => ctx };

        vi.spyOn(document, 'createElement').mockReturnValueOnce(canvas as never);

        maskToAlpha({ naturalWidth: 2, naturalHeight: 1 } as HTMLImageElement);

        expect(Array.from(pixels)).toEqual([255, 255, 255, 200, 255, 255, 255, 0]);
        expect(ctx.putImageData).toHaveBeenCalled();
    });

    it('returns null without a 2d context', () => {
        vi.spyOn(document, 'createElement').mockReturnValueOnce({ getContext: () => null } as never);

        expect(maskToAlpha({ naturalWidth: 1, naturalHeight: 1 } as HTMLImageElement)).toBeNull();
    });
});
