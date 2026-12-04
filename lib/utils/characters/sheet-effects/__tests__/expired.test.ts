import { describe, expect, it } from 'vitest';

import { hasExpiredSheetEffects } from '../expired';

describe('hasExpiredSheetEffects', () => {
    it('detects an expired entry on a sheet or in a list', () => {
        const sheet = { sheetEffects: [{ expiresAt: 100 }] };

        expect(hasExpiredSheetEffects(sheet, 100)).toBe(true);
        expect(hasExpiredSheetEffects([{}, sheet], 150)).toBe(true);
    });

    it('ignores live entries and unrelated data', () => {
        expect(
            hasExpiredSheetEffects({ sheetEffects: [{ expiresAt: 101 }] }, 100)
        ).toBe(false);
        expect(hasExpiredSheetEffects({ id: 'x' }, 100)).toBe(false);
        expect(hasExpiredSheetEffects(undefined, 100)).toBe(false);
    });
});
