import { describe, expect, it, vi } from 'vitest';

import { convertMarks } from '../convert/convert';
import { unitPrices } from '../convert/reserve';
import type { MagicMarks, Reserve, ReserveUnit } from '../convert/types';

import '@/lib/test/install-systems';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { scaleRules } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import {
    type MagicLayersRules,
    MagicLayersShape,
} from '@/lib/utils/rules/magic-layers/schema';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/utils/rules/systems/lookup', async (orig) => {
    const actual =
        await orig<typeof import('@/lib/utils/rules/systems/lookup')>();

    const { d6poolWith } = await import(
        '@/lib/__tests__/fixtures/d6pool/extended'
    );

    const ten = d6poolWith({ limits: { spellRank: { min: 0, max: 10 } } });

    return {
        ...actual,
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) =>
            rules.system.key === 'd6pool' ? ten : actual.ruleSystemOf(rules),
    };
});

const d20 = { system: { key: 'dnd5e' } };

const ten = { system: { key: 'd6pool' } };

const layers = MAGIC_LAYERS_DEFAULTS;

describe('byRank', () => {
    it('leaves the tables of a system with nine ranks as they are', () => {
        expect(byRank(d20, layers)).toBe(layers);
    });

    it('adds the tenth level', () => {
        const long = byRank(ten, layers);

        expect(long.prices).toEqual([...layers.prices, 15]);
        expect(long.charges.uses).toEqual([
            ...layers.charges.uses,
            layers.charges.uses[8],
        ]);
        expect(layers.prices).toHaveLength(9);
    });

    it('scales the tenth price with the ninth, within the field bounds', () => {
        const long = byRank(ten, {
            ...layers,
            prices: layers.prices.map((p) => p * 10),
            healthPrices: Array<number>(9).fill(99),
        });

        expect(long.prices[9]).toBe(150);
        expect(long.healthPrices[9]).toBe(99);
    });

    it('accepts nine or ten prices only', () => {
        const parse = (length: number) =>
            MagicLayersShape.safeParse({
                ...layers,
                prices: Array(length).fill(1),
            }).success;

        expect([8, 9, 10, 11].map(parse)).toEqual([false, true, true, false]);
    });
});

describe('tenth rank in the sheet and in player views', () => {
    it('returns the same marks after slots, mana and slots', () => {
        const rules = (payment: MagicLayersRules['payment']) =>
            ({
                ...ten,
                magicLayers: { ...layers, payment },
            }) as Ruleset;

        const prices = unitPrices(rules('system'), rules('mana'));

        const unit = (level: number, max: number): ReserveUnit => ({
            key: String(level),
            level,
            max,
            value: prices[level - 1],
        });

        const slots: Reserve = {
            kind: 'slots',
            units: [unit(9, 1), unit(10, 1)],
        };

        const mana: Reserve = {
            kind: 'mana',
            max: prices[8] + prices[9],
            refill: { rest: 'long' },
        };

        const spent: MagicMarks = { slotsSpent: { '10': 1 } };

        const inMana = convertMarks(slots, mana, spent);

        expect(prices).toHaveLength(10);
        expect(inMana.charges?.[MANA_KEY]?.used).toBe(prices[9]);
        expect(convertMarks(mana, slots, inMana)).toEqual(spent);
    });

    it('hides every price of a hidden scale', () => {
        const rules = scaleRules('dm');

        const long = {
            ...rules,
            magicLayers: { ...rules.magicLayers, prices: Array(10).fill(37) },
        };

        expect(stripPlayerHiddenRules(long).magicLayers.prices).toEqual(
            Array(10).fill(0)
        );
    });
});
