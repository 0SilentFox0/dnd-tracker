import { describe, expect, it, vi } from 'vitest';

import { encodeOpaqueImage } from '../encode-opaque';

const canvasReturning = (types: Record<string, string>) => ({
    toBlob: vi.fn(async (type: string) => new Blob(['x'], { type: types[type] })),
});

describe('encodeOpaqueImage', () => {
    it('keeps WebP when the browser encodes it', async () => {
        const canvas = canvasReturning({ 'image/webp': 'image/webp' });

        expect((await encodeOpaqueImage(canvas, 0.8)).type).toBe('image/webp');
        expect(canvas.toBlob).toHaveBeenCalledTimes(1);
    });

    it('falls back to JPEG when the browser returns PNG for WebP', async () => {
        const canvas = canvasReturning({ 'image/webp': 'image/png', 'image/jpeg': 'image/jpeg' });

        expect((await encodeOpaqueImage(canvas, 0.8)).type).toBe('image/jpeg');
    });
});
