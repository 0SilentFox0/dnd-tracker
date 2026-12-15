import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { encodeTile } from '../encode';

describe('encodeTile', () => {
    it('encodes a smooth image as 256x256 WebP without alpha', async () => {
        const src = await sharp({
            create: {
                width: 1024,
                height: 1024,
                channels: 4,
                background: { r: 90, g: 120, b: 80, alpha: 1 },
            },
        })
            .png()
            .toBuffer();

        const out = await encodeTile(src);

        const meta = await sharp(out).metadata();

        expect(meta.format).toBe('webp');
        expect([meta.width, meta.height]).toEqual([256, 256]);
        expect(meta.hasAlpha).toBe(false);
        expect(out.length).toBeLessThanOrEqual(24 * 1024);
    });

    it('throws when noise exceeds the budget', async () => {
        const src = await sharp(randomBytes(256 * 256 * 3), {
            raw: { width: 256, height: 256, channels: 3 },
        })
            .png()
            .toBuffer();

        await expect(encodeTile(src)).rejects.toThrow(/budget/);
    });
});
