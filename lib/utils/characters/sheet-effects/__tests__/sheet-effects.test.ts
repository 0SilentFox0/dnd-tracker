import { describe, expect, it } from 'vitest';

import {
    readSheetEffects,
    upsertSheetEffect,
    withoutConcentrationOf,
} from '../read';
import type { SheetEffectEntry } from '../schema';
import { sheetActiveEffects } from '../to-active';

const entry = (over: Partial<SheetEffectEntry> = {}): SheetEffectEntry => ({
    id: 'e1',
    spellId: 's1',
    name: 'Water Breathing',
    casterId: 'c1',
    casterName: 'Mage',
    expiresAt: 100,
    ...over,
});

describe('readSheetEffects', () => {
    it('drops expired and broken entries, keeps the rest', () => {
        const raw = [
            entry({ id: 'a', expiresAt: 100 }),
            entry({ id: 'b', expiresAt: 50 }),
            entry({ id: 'c', expiresAt: 60 }),
            { id: 'bad' },
            'junk',
        ];

        expect(readSheetEffects(raw, 60).map((e) => e.id)).toEqual(['a']);
    });

    it('returns [] for non-arrays', () => {
        expect(readSheetEffects({}, 0)).toEqual([]);
        expect(readSheetEffects(null, 0)).toEqual([]);
    });
});

describe('upsertSheetEffect', () => {
    it('replaces the same spellId and prunes expired', () => {
        const list = [
            entry({ id: 'old', spellId: 's1' }),
            entry({ id: 'dead', spellId: 's2', expiresAt: 5 }),
            entry({ id: 'other', spellId: 's3' }),
        ];

        const out = upsertSheetEffect(list, entry({ id: 'new' }), 10);

        expect(out.map((e) => e.id)).toEqual(['other', 'new']);
    });
});

describe('withoutConcentrationOf', () => {
    it('keeps foreign and non-concentration entries', () => {
        const list = [
            entry({ id: 'mine', concentration: true }),
            entry({ id: 'plain' }),
            entry({ id: 'foreign', casterId: 'c2', concentration: true }),
        ];

        expect(withoutConcentrationOf(list, 'c1').map((e) => e.id)).toEqual([
            'plain',
            'foreign',
        ]);
    });
});

describe('sheetActiveEffects', () => {
    it('converts remaining minutes to rounds', () => {
        const [e] = sheetActiveEffects([entry({ expiresAt: 13 })], 10, 2);

        expect(e.duration).toBe(30);
        expect(e.id).toBe('sheet:e1');
        expect(e.abilityKey).toBe('sheet:e1');
    });

    it('caps at a day of rounds', () => {
        const [e] = sheetActiveEffects([entry({ expiresAt: 2880 })], 0, 1);

        expect(e.duration).toBe(14400);
    });

    it('skips entries expiring now', () => {
        expect(sheetActiveEffects([entry({ expiresAt: 10 })], 10, 1)).toEqual(
            []
        );
    });

    it('maps modifiers to abilityEffects', () => {
        const modifiers = [
            { kind: 'acBonus', value: 1 },
        ] as unknown as SheetEffectEntry['modifiers'];

        const [e] = sheetActiveEffects([entry({ modifiers })], 0, 1);

        expect(e.abilityEffects).toEqual(modifiers);
    });
});
