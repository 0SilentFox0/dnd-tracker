import { describe, expect, it } from 'vitest';

import {
    DEFAULT_PRICES,
    MAGIC_LAYERS_DEFAULTS,
    MANA_PRICES,
} from '../defaults';
import type { MagicLayersRules, MagicPayment } from '../schema';
import { switchPayment } from '../switch-payment';

import { FormulaSchema } from '@/lib/utils/abilities/schema/common';

const layersOf = (patch: Partial<MagicLayersRules> = {}): MagicLayersRules => ({
    ...MAGIC_LAYERS_DEFAULTS,
    ...patch,
});

const chain = (
    start: MagicLayersRules,
    payments: MagicPayment[],
    opts: Parameters<typeof switchPayment>[2]
) =>
    payments.reduce(
        (layers, p) => ({ ...layers, ...switchPayment(layers, p, opts) }),
        start
    );

describe('switchPayment', () => {
    it('prices mana in tens on the way from slots', () => {
        const patch = switchPayment(layersOf(), 'mana', {});

        expect(patch.prices).toEqual([20, 30, 50, 60, 70, 90, 100, 110, 130]);
        expect(patch).not.toHaveProperty('healthPrices');
    });

    it('leaves the prices of a campaign already on mana', () => {
        expect(
            switchPayment(layersOf({ payment: 'mana' }), 'mana', {})
        ).toEqual({ payment: 'mana' });
    });

    it('leaves prices the DM has edited', () => {
        const prices = [1, 1, 1, 1, 1, 1, 1, 1, 1];

        for (const payment of ['mana', 'scale'] as const)
            expect(
                switchPayment(layersOf({ prices }), payment, {})
            ).not.toHaveProperty('prices');
    });

    it('takes the tens back for a scale and gives them again for mana', () => {
        const opts = { scaleId: 'heat' };

        const scaled = chain(layersOf(), ['mana', 'scale'], opts);

        expect(scaled.prices).toEqual(DEFAULT_PRICES);
        expect(scaled.scale).toEqual({ id: 'heat', change: 'spend' });
        expect(chain(scaled, ['mana'], opts).prices).toEqual(MANA_PRICES);
    });

    const weighing = { defaultMax: { formula: '(intb + wpb) * 3' } };

    const scaledMax = { formula: '((intb + wpb) * 3) * 10' };

    it('scales the rate and the maximum once where spells have weights', () => {
        const once = chain(layersOf(), ['mana'], { weighing });

        expect(once.weight.perUnit).toBe(10);
        expect(once.mana.max).toEqual(scaledMax);
        expect(FormulaSchema.safeParse(once.mana.max).success).toBe(true);
        expect(once.prices).toEqual(DEFAULT_PRICES);
        expect(chain(once, ['mana'], { weighing }).mana.max).toEqual(scaledMax);
    });

    it('undoes its own scaling for a scale', () => {
        const scaled = chain(layersOf(), ['mana', 'scale'], { weighing });

        expect(scaled.weight.perUnit).toBe(1);
        expect(scaled.mana.max).toBe('slots');

        const again = chain(scaled, ['mana'], { weighing });

        expect(again.weight.perUnit).toBe(10);
        expect(again.mana.max).toEqual(scaledMax);
    });

    it('leaves a stored mana campaign as it is when the cards are clicked through', () => {
        const stored = layersOf({ payment: 'mana' });

        for (const away of ['system', 'scale', 'copies'] as const) {
            const opts = { stored, scaleId: 'heat' };

            expect(chain(stored, [away, 'mana'], opts)).toEqual(stored);
        }
    });

    it('does the same where spells have weights', () => {
        const stored = layersOf({ payment: 'mana' });

        expect(
            chain(stored, ['system', 'mana'], { stored, weighing })
        ).toEqual(stored);
    });

    it('takes the tens off on the way back to the stored payment', () => {
        const stored = layersOf();

        expect(chain(stored, ['mana', 'system'], { stored })).toEqual(stored);
        expect(
            chain(stored, ['mana', 'system'], { stored, weighing })
        ).toEqual(stored);
    });

    it('keeps the prices the DM has edited on the way back', () => {
        const stored = layersOf({ payment: 'mana' });

        const prices = [1, 1, 1, 1, 1, 1, 1, 1, 1];

        const edited = {
            ...chain(stored, ['system'], { stored }),
            prices,
        };

        expect(chain(edited, ['mana'], { stored }).prices).toEqual(prices);
    });

    it('keeps a rate or a maximum the DM has edited', () => {
        const rate = layersOf({
            payment: 'mana',
            weight: { ...MAGIC_LAYERS_DEFAULTS.weight, perUnit: 4 },
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: scaledMax },
        });

        const patch = switchPayment(rate, 'scale', { weighing });

        expect(patch).not.toHaveProperty('weight');
        expect(patch).not.toHaveProperty('mana');
    });
});
