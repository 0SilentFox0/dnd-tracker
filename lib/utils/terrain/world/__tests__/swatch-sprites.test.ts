import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { natureSprite, styleFramePath } from '../swatch-sprites';

import { NATURE_BRUSHES, WORLD_SCALES } from '@/lib/constants/terrain/world-channels';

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

const STYLE_FRAME_FILES: readonly string[] = [
    ...(['painted', 'schematic'] as const).map((v) => styleFramePath('look', v)),
    ...(['color', 'ink'] as const).map((v) => styleFramePath('style', v)),
    ...(['inkarnate', 'bright'] as const).map((v) => styleFramePath('tone', v)),
    ...WORLD_SCALES.map((v) => styleFramePath('symbol-scale', v)),
];

describe('styleFramePath', () => {
    it('builds a webp path per dimension and value', () => {
        expect(styleFramePath('look', 'painted')).toBe('/assets/terrain/style-previews/look-painted.webp');
        expect(styleFramePath('symbol-scale', 3)).toBe('/assets/terrain/style-previews/symbol-scale-3.webp');
    });

    it('has a committed frame for every card value', () => {
        expect(STYLE_FRAME_FILES).toHaveLength(2 + 2 + 2 + 4);

        for (const file of STYLE_FRAME_FILES) expect(existsSync(join(process.cwd(), 'public', file))).toBe(true);
    });
});
