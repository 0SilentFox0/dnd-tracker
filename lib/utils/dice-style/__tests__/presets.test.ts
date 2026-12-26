import { describe, expect, it } from 'vitest';

import {
    DICE_FACE_KEYS,
    DICE_PRESETS,
} from '@/lib/constants/media/dice-style';
import { diceStyleSchema } from '@/lib/schemas/account/dice-style';
import { contrastRatio } from '@/lib/theme/contrast-text-color';
import { applyPreset, isStandardDiceStyle } from '@/lib/utils/dice-style';
import type { DicePresetId } from '@/types/media/dice-style';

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
        const style = applyPreset(id);

        expect(diceStyleSchema.safeParse(style).success).toBe(true);
    });

    it.each(ids)('applyPreset(%s) always yields a standard style', (id) => {
        const next = applyPreset(id);

        expect(next.imageUrl).toBeNull();
        expect(isStandardDiceStyle(next)).toBe(true);
    });
});
