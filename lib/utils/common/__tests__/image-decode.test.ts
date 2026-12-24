import { afterEach, describe, expect, it, vi } from 'vitest';

import { imageSizeOf, loadImage } from '../image-decode';

describe('loadImage in a worker', () => {
    afterEach(() => vi.unstubAllGlobals());

    const setup = (ok: boolean) => {
        const bitmap = {};

        const fetch = vi.fn(async () => ({ ok, blob: async () => new Blob(['x']) }));

        vi.stubGlobal('fetch', fetch);
        vi.stubGlobal('self', { location: { origin: 'https://app.test' } });
        vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));

        return { bitmap, fetch };
    };

    it('gives the bitmap of a file of the app', async () => {
        const { bitmap, fetch } = setup(true);

        expect(await loadImage('/assets/a.webp')).toBe(bitmap);
        expect(fetch).toHaveBeenCalledWith(new URL('https://app.test/assets/a.webp'));
    });

    it('fails where there is no picture', async () => {
        setup(false);

        await expect(loadImage('/assets/a.webp')).rejects.toThrow('/assets/a.webp');
    });
});

describe('imageSizeOf', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('returns the bitmap size and closes the bitmap', async () => {
        const close = vi.fn();

        vi.stubGlobal(
            'createImageBitmap',
            vi.fn().mockResolvedValue({ width: 30, height: 20, close })
        );

        await expect(imageSizeOf(new Blob(['x']))).resolves.toEqual({
            width: 30,
            height: 20,
        });
        expect(close).toHaveBeenCalledOnce();
    });

    it('rejects when the image cannot be decoded', async () => {
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn().mockRejectedValue(new Error('bad'))
        );

        await expect(imageSizeOf(new Blob(['x']))).rejects.toThrow('bad');
    });
});
