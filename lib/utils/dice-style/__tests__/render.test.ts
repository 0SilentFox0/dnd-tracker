import { describe, expect, it } from 'vitest';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import {
    faceColor,
    materialParams,
    needsOutline,
    styleKey,
} from '@/lib/utils/dice-style';
import type { DiceStyle } from '@/types/media/dice-style';

describe('styleKey', () => {
    it('is equal for deep-equal styles and ignores preset', () => {
        const copy: DiceStyle = {
            ...CLASSIC_DICE_STYLE,
            faces: { ...CLASSIC_DICE_STYLE.faces },
            preset: null,
        };

        expect(styleKey(copy)).toBe(styleKey(CLASSIC_DICE_STYLE));
    });

    it('changes with any render field', () => {
        const base = styleKey(CLASSIC_DICE_STYLE);

        const variants: DiceStyle[] = [
            {
                ...CLASSIC_DICE_STYLE,
                faces: { ...CLASSIC_DICE_STYLE.faces, '8': '#000000' },
            },
            { ...CLASSIC_DICE_STYLE, ink: '#000000' },
            { ...CLASSIC_DICE_STYLE, material: 'metal' },
            { ...CLASSIC_DICE_STYLE, imageUrl: 'https://x.test/a.webp' },
            { ...CLASSIC_DICE_STYLE, imageOpacity: 0.9 },
        ];

        for (const v of variants) expect(styleKey(v)).not.toBe(base);
    });
});

describe('faceColor', () => {
    it('matches the classic table', () => {
        expect(faceColor(CLASSIC_DICE_STYLE, 20)).toBe('#5a46c8');
        expect(faceColor(CLASSIC_DICE_STYLE, 4)).toBe('#2f8f4e');
        expect(faceColor(CLASSIC_DICE_STYLE, 6)).toBe('#2f76b8');
        expect(faceColor(CLASSIC_DICE_STYLE, 8)).toBe('#b8512a');
        expect(faceColor(CLASSIC_DICE_STYLE, 10)).toBe('#7a3fc4');
        expect(faceColor(CLASSIC_DICE_STYLE, 12)).toBe('#b8922a');
    });
});

describe('needsOutline', () => {
    it('is true with an image', () => {
        expect(
            needsOutline(
                { ...CLASSIC_DICE_STYLE, imageUrl: 'https://x.test/a.webp' },
                20
            )
        ).toBe(true);
    });

    it('is false for classic', () => {
        expect(needsOutline(CLASSIC_DICE_STYLE, 20)).toBe(false);
    });

    it('is true for a pale face with white ink', () => {
        expect(
            needsOutline(
                {
                    ...CLASSIC_DICE_STYLE,
                    faces: { ...CLASSIC_DICE_STYLE.faces, '20': '#e8dcc4' },
                },
                20
            )
        ).toBe(true);
    });
});

describe('materialParams', () => {
    it('keeps plastic at the classic values', () => {
        expect(materialParams('plastic')).toMatchObject({
            kind: 'physical',
            roughness: 0.38,
            metalness: 0.12,
        });
    });

    it('uses physical for glass', () => {
        expect(materialParams('glass').kind).toBe('physical');
    });
});
