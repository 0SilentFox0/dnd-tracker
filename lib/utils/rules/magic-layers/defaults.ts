import type { MagicLayersRules } from './schema';

export const MAX_MANA = 9999;

/** A campaign switched to mana counts it in tens */
export const MANA_SCALE = 10;

/** The die of the roll a campaign asks for a spell */
export const LAYER_ROLL_SIDES = 20;

export const DEFAULT_PRICES: readonly number[] = [2, 3, 5, 6, 7, 9, 10, 11, 13];

export const MANA_PRICES: readonly number[] = DEFAULT_PRICES.map(
    (p) => p * MANA_SCALE
);

export const DEFAULT_CHARGE_USES: readonly number[] = [3, 3, 3, 2, 2, 1, 1, 1, 1];

export const MAGIC_LAYERS_DEFAULTS: MagicLayersRules = {
    payment: 'system',
    shortfall: 'refuse',
    prices: [...DEFAULT_PRICES],
    healthPrices: [...DEFAULT_PRICES],
    mana: { name: '', color: '#4f81bd', view: 'bar', max: 'slots' },
    charges: { uses: [...DEFAULT_CHARGE_USES], per: 'long' },
    scale: null,
    recovery: { short: 'none', perRound: 0, start: 'full' },
    roll: null,
    weight: { perUnit: 1, healthPerUnit: 0.5, testFail: 'half' },
};
