import { STATUS_COIN } from '../downtime/constants';
import { parseStatus, type Status } from '../downtime/status';
import type { CoinAmount } from '../downtime/types';

import { rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';

/** Named in the `wfrpTrappings` texts: the rules do not know the campaign language */
export const TRAPPING_KEYS = [
    'clothing',
    'dagger',
    'pouch',
    'slingBag',
    'writingKit',
    'parchment',
    'cloak',
    'hat',
    'lunch',
    'fineClothing',
    'tweezers',
    'earPick',
    'comb',
    'rations',
    'backpack',
    'tinderbox',
    'blanket',
    'flaskOfSpirits',
    'candle',
    'matches',
    'hoodOrMask',
    'handWeapon',
] as const;

export type TrappingKey = (typeof TRAPPING_KEYS)[number];

export const CAREER_CLASSES = [
    'academic',
    'burgher',
    'courtier',
    'peasant',
    'ranger',
    'riverfolk',
    'rogue',
    'warrior',
] as const;

export type CareerClass = (typeof CAREER_CLASSES)[number];

export type StartingItem = { name: string; quantity: number };

export type StartingTrapping = { key: TrappingKey; quantity: number };

type ClassKit = {
    key: TrappingKey;
    quantity: number | `${number}d${number}`;
}[];

const one = (...keys: TrappingKey[]) =>
    keys.map((key) => ({ key, quantity: 1 }));

/** Every character begins with these (p39) */
const EVERYONE_TRAPPINGS = one('clothing', 'dagger', 'pouch');

/** Beginning Trappings by Class (p39) */
const CLASS_TRAPPINGS: Record<CareerClass, ClassKit> = {
    academic: [
        ...one('slingBag', 'writingKit'),
        { key: 'parchment', quantity: '1d10' },
    ],
    burgher: one('cloak', 'hat', 'slingBag', 'lunch'),
    courtier: one('fineClothing', 'tweezers', 'earPick', 'comb'),
    peasant: one('cloak', 'slingBag', 'rations'),
    ranger: one('cloak', 'backpack', 'tinderbox', 'blanket', 'rations'),
    riverfolk: one('cloak', 'slingBag', 'flaskOfSpirits'),
    rogue: [
        { key: 'slingBag', quantity: 1 },
        { key: 'candle', quantity: 2 },
        { key: 'matches', quantity: '1d10' },
        { key: 'hoodOrMask', quantity: 1 },
    ],
    warrior: one('handWeapon'),
};

export function beginningTrappings(
    cls: CareerClass | undefined,
    rng: Rng
): StartingTrapping[] {
    const kit = cls ? CLASS_TRAPPINGS[cls] : [];

    return [
        ...EVERYONE_TRAPPINGS,
        ...kit.map(({ key, quantity }) => ({
            key,
            quantity:
                typeof quantity === 'number'
                    ? quantity
                    : rollDice(quantity, rng),
        })),
    ];
}

/** Starting wealth by Status of the first Career Level (p39) */
export function startingWealth(status: Status, rng: Rng): CoinAmount {
    const { tier, level } = status;

    const amount =
        tier === 'brass'
            ? 20 + rollDice(`${2 * level}d10`, rng)
            : tier === 'silver'
              ? 10 + rollDice(`${level}d10`, rng)
              : 2 + level;

    return { coin: STATUS_COIN[tier], amount };
}

export const startingWealthOf = (raw: string | undefined, rng: Rng) =>
    startingWealth(parseStatus(raw), rng);
