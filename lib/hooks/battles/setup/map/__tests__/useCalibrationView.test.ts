import { describe, expect, it } from 'vitest';

import { pointerToImage } from '@/lib/hooks/battles/setup/map/useCalibrationView';

describe('pointerToImage', () => {
    const box = { left: 100, top: 50, width: 200, height: 100 };

    it('maps the client point into image pixels', () => {
        expect(
            pointerToImage({ x: 200, y: 100 }, box, {
                width: 1000,
                height: 400,
            })
        ).toEqual({ x: 500, y: 200 });
    });

    it('scales a zoomed surface to the same image point', () => {
        expect(
            pointerToImage(
                { x: 100, y: 50 },
                { left: 100, top: 50, width: 400, height: 200 },
                { width: 1000, height: 400 }
            )
        ).toEqual({ x: 0, y: 0 });
    });
});
