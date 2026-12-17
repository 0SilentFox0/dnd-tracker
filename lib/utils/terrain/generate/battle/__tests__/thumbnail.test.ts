import { describe, expect, it } from 'vitest';

import { renderThumbnail } from '../thumbnail';
import { make } from './helpers';

describe('renderThumbnail', () => {
    it('is an opaque image bounded to 320px with the scene aspect ratio', () => {
        const { scene, masks } = make(5);

        const img = renderThumbnail(scene, masks);

        expect(Math.max(img.w, img.h)).toBeLessThanOrEqual(320);
        expect(img.w / img.h).toBeCloseTo(masks.w / masks.h, 1);
        expect(img.rgba).toHaveLength(img.w * img.h * 4);

        for (let i = 3; i < img.rgba.length; i += 4) expect(img.rgba[i]).toBe(255);
    });

    it('uses more than one colour when the scene has several materials', () => {
        const { scene, masks } = make(5);

        const img = renderThumbnail(scene, masks);

        const seen = new Set<number>();

        for (let i = 0; i < img.rgba.length; i += 4) seen.add((img.rgba[i] << 16) | (img.rgba[i + 1] << 8) | img.rgba[i + 2]);

        expect(scene.materials.length).toBeGreaterThan(0);
        expect(seen.size).toBeGreaterThan(3);
    });
});
