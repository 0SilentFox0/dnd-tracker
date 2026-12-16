import { describe, expect, it } from 'vitest';

import { parseSheetView } from '@/lib/server/characters/core/read-sheet';

describe('parseSheetView', () => {
    it('summary is recognised, anything else falls back to the full sheet', () => {
        expect(parseSheetView('summary')).toBe('summary');
        expect(parseSheetView('bogus')).toBe('full');
        expect(parseSheetView('')).toBe('full');
        expect(parseSheetView(null)).toBe('full');
    });
});
