import { DEFAULT_PRICES, MANA_PRICES, MANA_SCALE } from './defaults';
import type { MagicLayersRules, MagicPayment } from './schema';

/** Against a default table, which ends at the ninth level */
const same = (a: readonly number[], table: readonly number[]) =>
    table.every((n, i) => n === a[i]);

interface SwitchOptions {
    scaleId?: string;
    weighing?: { defaultMax: { formula: string } };
    /** The layers the campaign has saved: going back to their payment brings their numbers back */
    stored?: MagicLayersRules;
}

const scaledMaxOf = ({ weighing }: SwitchOptions) =>
    weighing && `(${weighing.defaultMax.formula}) * ${MANA_SCALE}`;

const isScaledWeight = (layers: MagicLayersRules, scaledMax?: string) =>
    layers.weight.perUnit === MANA_SCALE &&
    layers.mana.max !== 'slots' &&
    layers.mana.max.formula === scaledMax;

/** Never scales: only what `switchPayment` itself wrote into the draft is replaced */
function backToStored(
    layers: MagicLayersRules,
    stored: MagicLayersRules,
    opts: SwitchOptions
): Partial<MagicLayersRules> {
    const patch: Partial<MagicLayersRules> = { payment: stored.payment };

    if (
        same(layers.prices, DEFAULT_PRICES) ||
        same(layers.prices, MANA_PRICES)
    )
        patch.prices = [...stored.prices];

    const unscaled =
        layers.weight.perUnit === 1 && layers.mana.max === 'slots';

    if (opts.weighing && (unscaled || isScaledWeight(layers, scaledMaxOf(opts)))) {
        patch.weight = { ...layers.weight, perUnit: stored.weight.perUnit };
        patch.mana = { ...layers.mana, max: stored.mana.max };
    }

    if (
        stored.payment !== 'scale' &&
        layers.scale?.id === opts.scaleId &&
        layers.scale?.change === 'spend'
    )
        patch.scale = stored.scale;

    return patch;
}

/** The changes a newly picked payment brings; prices and formulas the DM has edited are theirs */
export function switchPayment(
    layers: MagicLayersRules,
    payment: MagicPayment,
    opts: SwitchOptions
): Partial<MagicLayersRules> {
    const { scaleId, stored } = opts;

    if (stored?.payment === payment && layers.payment !== payment)
        return backToStored(layers, stored, opts);

    const patch: Partial<MagicLayersRules> = { payment };

    const scaledMax = scaledMaxOf(opts);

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
        if (isScaledWeight(layers, scaledMax)) {
            patch.weight = { ...layers.weight, perUnit: 1 };
            patch.mana = { ...layers.mana, max: 'slots' };
        }

        if (!layers.scale && scaleId)
            patch.scale = { id: scaleId, change: 'spend' };
    }

    return patch;
}
