import { describe, expect, it } from 'vitest';

import { sheetDuration } from '../duration';
import { SheetEffectEntrySchema } from '../schema';
import { sheetActiveEffects } from '../to-active';

import '@/lib/test/install-systems';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { SheetEffectSchema } from '@/lib/utils/spells/model/fields/utility-effects';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpTestBonus } from '@/systems/wfrp/rules/percentile/test-bonus';

const wfrp = (stat: 'wp' | 'fel', value: number) => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, [stat]: value },
            }),
        },
    };
};

const dur = (amount: unknown, unit: string) =>
    ({ duration: { amount, unit } }) as never;

describe('sheetDuration', () => {
    it('keeps a plain number as before', () => {
        expect(sheetDuration(dur(2, 'hour'), wfrp('wp', 30), 0)).toEqual({
            rounds: 1200,
            minutes: 120,
        });
    });

    it('formula hours from the caster: WPB 3 -> 180 minutes', () => {
        expect(
            sheetDuration(dur({ formula: 'wpb' }, 'hour'), wfrp('wp', 35), 0)
                .minutes
        ).toBe(180);
    });

    it('formula rounds: FB 4 -> 4 rounds in battle, 1 minute out of it', () => {
        expect(
            sheetDuration(dur({ formula: 'fb' }, 'round'), wfrp('fel', 42), 0)
        ).toEqual({ rounds: 4, minutes: 1 });
    });

    it('reads sl from the cast', () => {
        expect(
            sheetDuration(dur({ formula: 'sl' }, 'minute'), wfrp('wp', 30), 5)
                .minutes
        ).toBe(5);
    });

    it('clamps the result to 1..99', () => {
        expect(
            sheetDuration(dur({ formula: '0' }, 'minute'), wfrp('wp', 30), 0)
                .minutes
        ).toBe(1);
        expect(
            sheetDuration(dur({ formula: '150' }, 'minute'), wfrp('wp', 30), 0)
                .minutes
        ).toBe(99);
    });

    it('a broken formula falls back to the minimum', () => {
        expect(
            sheetDuration(dur({ formula: '((' }, 'minute'), wfrp('wp', 30), 0)
                .minutes
        ).toBe(1);
    });
});

describe('sheet modifiers', () => {
    const base = { kind: 'sheetEffect', duration: { amount: 1, unit: 'hour' } };

    it('accepts a static system modifier and a round unit', () => {
        const parsed = SheetEffectSchema.safeParse({
            ...base,
            duration: { amount: { formula: 'fb' }, unit: 'round' },
            modifiers: [{ kind: 'wfrpTestMod', test: 'animal-care', sl: 2 }],
        });

        expect(parsed.success).toBe(true);
    });

    it('rejects a non-static system effect', () => {
        const parsed = SheetEffectSchema.safeParse({
            ...base,
            modifiers: [
                { kind: 'wfrpAttack', attack: { name: 'Bite', damage: 3 } },
            ],
        });

        expect(parsed.success).toBe(false);
    });

    it('a sheet entry with wfrpTestMod gives +2 SL on the matching test', () => {
        const entry = SheetEffectEntrySchema.parse({
            id: 'e',
            spellId: 's',
            name: 'Knot',
            casterId: 'c',
            casterName: 'C',
            modifiers: [{ kind: 'wfrpTestMod', test: 'animal-care', sl: 2 }],
            expiresAt: 500,
        });

        const w = wfrp('wp', 30);

        const p = {
            ...w,
            battleData: {
                ...w.battleData,
                activeEffects: sheetActiveEffects([entry], 100, 1),
            },
        };

        const hit = wfrpTestBonus([p], 'w', {
            skill: 'animal-care',
            characteristic: 'int',
        });

        const miss = wfrpTestBonus([p], 'w', {
            skill: 'cool',
            characteristic: 'wp',
        });

        expect(hit.sl).toBe(2);
        expect(miss.sl).toBe(0);
    });
});
