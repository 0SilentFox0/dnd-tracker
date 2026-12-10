import { describe, expect, it } from 'vitest';

import {
    CLASSIC_DICE_STYLE,
    DICE_FACE_KEYS,
    DICE_PRESETS,
} from '@/lib/constants/dice-style';
import { diceStyleSchema } from '@/lib/schemas/dice-style';
import { contrastRatio } from '@/lib/theme/contrast-text-color';
import { applyPreset } from '@/lib/utils/dice-style';
import type { DicePresetId } from '@/types/dice-style';

const ids = Object.keys(DICE_PRESETS) as DicePresetId[];

describe('presets', () => {
    it.each(ids.filter((id) => id !== 'classic'))(
        '%s ink has contrast >= 3 on every face',
        (id) => {
            const { ink, faces } = DICE_PRESETS[id];

            for (const k of DICE_FACE_KEYS)
                expect(contrastRatio(ink, faces[k])).toBeGreaterThanOrEqual(3);
        }
    );

    it.each(ids)('%s passes the schema', (id) => {
        const style = applyPreset(id, CLASSIC_DICE_STYLE);

        expect(diceStyleSchema.safeParse(style).success).toBe(true);
    });

    it('applyPreset keeps the image and opacity', () => {
        const withImage = {
            ...CLASSIC_DICE_STYLE,
            imageUrl: 'https://x.test/a.webp',
            imageOpacity: 0.8,
        };

        const next = applyPreset('obsidian', withImage);

        expect(next.preset).toBe('obsidian');
        expect(next.imageUrl).toBe(withImage.imageUrl);
        expect(next.imageOpacity).toBe(0.8);
        expect(next.ink).toBe(DICE_PRESETS.obsidian.ink);
    });
});
