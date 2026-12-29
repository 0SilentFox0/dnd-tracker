import { describe, expect, it } from 'vitest';

import { spentOf } from '../convert';
import { reserveOf, unitPrices } from '../reserve';

import '@/lib/test/install-systems';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import {
    copyKey,
    MANA_KEY,
    spellUseKey,
} from '@/lib/utils/battle/spell/pay/keys';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    DEFAULT_PRICES,
    MANA_PRICES,
} from '@/lib/utils/rules/magic-layers/defaults';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { BattleParticipant } from '@/types/battle';

const withLayers = (layers: Partial<MagicLayersRules>): Ruleset => ({
    ...DEFAULT_RULES,
    magicLayers: { ...DEFAULT_RULES.magicLayers, ...layers },
});

const slot = (max: number) => ({ max, current: max });

const hero = (): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { '1': slot(4), '2': slot(3), '3': slot(2) },
            knownSpells: ['a'],
        },
    };
};

const reserve = (rules: Ruleset, stored: unknown = null) =>
    reserveOf(
        withMagicLayer(hero(), {
            rules,
            stored,
            levels: { a: 1 },
            names: { a: 'A' },
        }),
        rules,
        MANA_PRICES
    );

describe('reserveOf', () => {
    it('reads slots under the system payment', () => {
        const r = reserve(DEFAULT_RULES);

        expect(r.kind).toBe('slots');
        expect(spentOf(r, {}).total).toBe(270);
    });

    it('reads the mana pool', () => {
        expect(reserve(withLayers({ payment: 'mana' }))).toEqual({
            kind: 'mana',
            max: 27,
            refill: { rest: 'long' },
        });
    });

    it('counts the free places of copies in the whole', () => {
        const r = reserve(withLayers({ payment: 'copies' }), {
            copies: { '1:a': 1 },
        });

        expect(r).toMatchObject({
            kind: 'copies',
            units: expect.arrayContaining([
                expect.objectContaining({ key: copyKey(1, 'a'), max: 1 }),
                expect.objectContaining({ key: null, level: 1, max: 3 }),
            ]),
        });
        expect(spentOf(r, {}).total).toBe(270);
    });

    it('reads the charges of known spells', () => {
        expect(reserve(withLayers({ payment: 'charges' }))).toEqual({
            kind: 'charges',
            units: [
                {
                    key: spellUseKey('a'),
                    level: 1,
                    value: 20,
                    max: 3,
                    refill: { rest: 'long' },
                },
            ],
        });
    });

    it.each(['health', 'scale', 'none'] as const)(
        'has none under %s',
        (payment) => {
            expect(reserve(withLayers({ payment }))).toEqual({ kind: 'none' });
        }
    );

    it('has none where the pool does not outlive a battle', () => {
        const mana = withLayers({
            payment: 'mana',
            recovery: {
                ...DEFAULT_RULES.magicLayers.recovery,
                start: 'empty',
            },
        });

        const charges = withLayers({
            payment: 'charges',
            charges: { ...DEFAULT_RULES.magicLayers.charges, per: 'battle' },
        });

        expect(reserve(mana)).toEqual({ kind: 'none' });
        expect(reserve(charges)).toEqual({ kind: 'none' });
        expect(
            withMagicLayer(hero(), { rules: mana, stored: null }).battleData
                .pools?.[MANA_KEY]
        ).toBeDefined();
    });
});

describe('unitPrices', () => {
    const tens = withLayers({ payment: 'mana', prices: [...MANA_PRICES] });

    it('takes the prices of the side with mana, the new one first', () => {
        const old = withLayers({ payment: 'mana' });

        expect(unitPrices(DEFAULT_RULES, tens)).toEqual(MANA_PRICES);
        expect(unitPrices(tens, DEFAULT_RULES)).toEqual(MANA_PRICES);
        expect(unitPrices(tens, old)).toEqual(DEFAULT_PRICES);
    });

    it('weighs a free level as usual', () => {
        const free = withLayers({
            payment: 'mana',
            prices: [0, 30, 50, 60, 70, 90, 100, 110, 130],
        });

        expect(unitPrices(DEFAULT_RULES, free)[0]).toBe(2);
    });
});
