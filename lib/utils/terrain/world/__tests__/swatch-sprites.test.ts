import { describe, expect, it } from 'vitest';

import { natureSprite, STYLE_FRAME_FILES, styleFramePath } from '../swatch-sprites';

import { NATURE_BRUSHES } from '@/lib/constants/terrain/world-channels';

describe('natureSprite', () => {
    it.each(['color', 'ink'] as const)('resolves a sprite for every nature brush in %s', (style) => {
        for (const brush of NATURE_BRUSHES) {
            expect(natureSprite(brush, style)).toMatch(new RegExp(`/stamps/${style}/wm-`));
        }
    });

    it('maps forest, mount and hills to their catalog categories', () => {
        expect(natureSprite('forest', 'color')).toContain('/wm-forest-clump/');
        expect(natureSprite('mount', 'color')).toContain('/wm-mountain/');
        expect(natureSprite('hills', 'color')).toContain('/wm-hill/');
    });
});

describe('styleFramePath', () => {
    it('builds a webp path per dimension and value', () => {
        expect(styleFramePath('look', 'painted')).toBe('/assets/terrain/style-previews/look-painted.webp');
        expect(styleFramePath('scale', 3)).toBe('/assets/terrain/style-previews/scale-3.webp');
    });

    it('lists one file per card value', () => {
        expect(STYLE_FRAME_FILES).toHaveLength(2 + 2 + 2 + 4);
        expect(new Set(STYLE_FRAME_FILES).size).toBe(STYLE_FRAME_FILES.length);
    });
});
