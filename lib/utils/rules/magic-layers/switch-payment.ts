import { DEFAULT_PRICES, MANA_PRICES, MANA_SCALE } from './defaults';
import type { MagicLayersRules, MagicPayment } from './schema';

const same = (a: readonly number[], b: readonly number[]) =>
    a.every((n, i) => n === b[i]);

/** The changes a newly picked payment brings; prices and formulas the DM has edited are theirs */
export function switchPayment(
    layers: MagicLayersRules,
    payment: MagicPayment,
    opts: { scaleId?: string; weighing?: { defaultMax: { formula: string } } }
): Partial<MagicLayersRules> {
    const { scaleId, weighing } = opts;

    const patch: Partial<MagicLayersRules> = { payment };

    const scaledMax =
        weighing && `(${weighing.defaultMax.formula}) * ${MANA_SCALE}`;

    if (payment === 'mana' && layers.payment !== 'mana') {
        if (scaledMax) {
            if (layers.weight.perUnit === 1 && layers.mana.max === 'slots') {
                patch.weight = { ...layers.weight, perUnit: MANA_SCALE };
                patch.mana = { ...layers.mana, max: { formula: scaledMax } };
            }
        } else if (same(layers.prices, DEFAULT_PRICES))
            patch.prices = [...MANA_PRICES];
    }

    if (payment === 'scale') {
        if (same(layers.prices, MANA_PRICES))
            patch.prices = [...DEFAULT_PRICES];

        // left scaled, the next switch to mana would not scale again
        if (
            layers.weight.perUnit === MANA_SCALE &&
            layers.mana.max !== 'slots' &&
            layers.mana.max.formula === scaledMax
        ) {
            patch.weight = { ...layers.weight, perUnit: 1 };
            patch.mana = { ...layers.mana, max: 'slots' };
        }

        if (!layers.scale && scaleId)
            patch.scale = { id: scaleId, change: 'spend' };
    }

    return patch;
}
