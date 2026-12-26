import { describe, expect, it } from 'vitest';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import { parseStoredDiceStyle } from '@/lib/utils/dice-style/parse';

describe('parseStoredDiceStyle', () => {
    it('roundtrips a valid style', () => {
        expect(parseStoredDiceStyle(CLASSIC_DICE_STYLE)).toEqual(
            CLASSIC_DICE_STYLE
        );
    });

    it('returns null for null and undefined', () => {
        expect(parseStoredDiceStyle(null)).toBeNull();
        expect(parseStoredDiceStyle(undefined)).toBeNull();
    });

    it('returns null for a missing face', () => {
        const { '20': _omit, ...faces } = CLASSIC_DICE_STYLE.faces;

        expect(parseStoredDiceStyle({ ...CLASSIC_DICE_STYLE, faces })).toBeNull();
    });

    it('returns null for bad hex, unknown material, bad opacity', () => {
        expect(
            parseStoredDiceStyle({ ...CLASSIC_DICE_STYLE, ink: '#zzz' })
        ).toBeNull();
        expect(
            parseStoredDiceStyle({ ...CLASSIC_DICE_STYLE, material: 'bronze' })
        ).toBeNull();
        expect(
            parseStoredDiceStyle({ ...CLASSIC_DICE_STYLE, imageOpacity: 1.5 })
        ).toBeNull();
    });
});
