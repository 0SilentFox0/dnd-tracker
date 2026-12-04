import { describe, expect, it } from 'vitest';

import { liveSheetEffects, sheetEffectLeft } from '../remaining';
import type { SheetEffectEntry } from '../schema';

const entry = (id: string, expiresAt: number): SheetEffectEntry => ({
    id,
    spellId: id,
    name: id,
    casterId: 'c',
    casterName: 'C',
    expiresAt,
});

describe('sheetEffectLeft', () => {
    it.each([
        [1, { unit: 'minutes', n: 1 }],
        [59, { unit: 'minutes', n: 59 }],
        [60, { unit: 'hours', n: 1 }],
        [61, { unit: 'hours', n: 2 }],
        [1440, { unit: 'days', n: 1 }],
        [1500, { unit: 'days', n: 2 }],
    ])('%i min', (minutes, expected) => {
        expect(sheetEffectLeft(minutes)).toEqual(expected);
    });
});

describe('liveSheetEffects', () => {
    it('drops entries the clock has passed', () => {
        const live = liveSheetEffects([entry('a', 100), entry('b', 130)], 100);

        expect(live.map((l) => l.entry.id)).toEqual(['b']);
        expect(live[0].left).toEqual({ unit: 'minutes', n: 30 });
    });

    it('keeps everything while the clock is unknown', () => {
        expect(liveSheetEffects([entry('a', 100)], undefined)).toHaveLength(1);
    });
});
