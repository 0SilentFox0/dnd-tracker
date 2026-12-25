import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { forestSprite, styleFramePath } from '../swatch-sprites';

import { WORLD_SCALES } from '@/lib/constants/terrain/world-channels';

describe('forestSprite', () => {
    it.each(['color', 'ink'] as const)('resolves a sprite in %s', (style) => {
        expect(forestSprite(style)).toContain(`/stamps/${style}/wm-forest-clump/`);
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
