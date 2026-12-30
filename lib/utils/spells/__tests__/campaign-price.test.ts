import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    campaignPriceTag,
    levelPriceRow,
    paysWithoutSlots,
} from '@/lib/utils/spells/campaign-price';

type Layers = Ruleset['magicLayers'];

const rules = (over: Partial<Layers> = {}, scales?: Ruleset['scales']) =>
    ({
        ...DEFAULT_RULES,
        ...(scales && { scales }),
        magicLayers: { ...DEFAULT_RULES.magicLayers, ...over },
    }) as Ruleset;

const prices = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const spell = { id: 's1', level: 2 };

const paramsOf = (r: Ruleset, s: object = spell) =>
    campaignPriceTag(r, s as typeof spell);

const scales = {
    list: [
        {
            id: 'fatigue',
            name: 'Fatigue',
            enabled: true,
            appliesTo: 'all',
        },
    ],
} as unknown as Ruleset['scales'];

describe('campaignPriceTag', () => {
    it('names a renamed reserve and falls back to the word for mana', () => {
        const mana = { ...DEFAULT_RULES.magicLayers.mana, name: 'Energy' };

        expect(paramsOf(rules({ payment: 'mana', prices, mana }))).toEqual({
            message: 'spells.price.named',
            params: { name: 'Energy', cost: 2 },
        });
        expect(paramsOf(rules({ payment: 'mana', prices }))).toMatchObject({
            params: { name: { message: 'spells.price.mana' }, cost: 2 },
        });
    });

    it('signs the price of a scale and says nothing when it is cut away', () => {
        const scale = { id: 'fatigue', change: 'gain' as const };

        expect(
            paramsOf(rules({ payment: 'scale', prices, scale }, scales))
        ).toMatchObject({ params: { name: 'Fatigue', cost: '+2' } });
        // what a player gets for a scale only the DM sees
        expect(
            paramsOf(rules({ payment: 'scale', scale: null }, scales))
        ).toBeUndefined();
    });

    it('shows health and the uses of the level', () => {
        expect(
            paramsOf(rules({ payment: 'health', healthPrices: prices }))
        ).toEqual({ message: 'spells.price.health', params: { cost: 2 } });
        expect(
            paramsOf(
                rules({
                    payment: 'charges',
                    charges: { uses: prices, per: 'long' },
                })
            )
        ).toEqual({ message: 'spells.price.charges', params: { uses: 2 } });
    });

    it('says nothing for the system, no payment, copies and cantrips', () => {
        for (const payment of ['system', 'none', 'copies'] as const)
            expect(paramsOf(rules({ payment, prices }))).toBeUndefined();

        expect(
            paramsOf(rules({ payment: 'mana', prices }), {
                id: 's1',
                level: 0,
            })
        ).toBeUndefined();
    });

    it('rows the prices by level only where the price follows it', () => {
        const row = levelPriceRow(rules({ payment: 'mana', prices }), [1, 3]);

        expect(row?.costs).toEqual([1, 3]);
        expect(
            levelPriceRow(rules({ payment: 'charges' }), [1])
        ).toBeUndefined();
        expect(paysWithoutSlots(rules({ payment: 'charges' }))).toBe(true);
        expect(paysWithoutSlots(rules())).toBe(false);
    });
});
