import type { CharacteristicKey } from './keys';

export const CHAR_STATS = {
    ws: 'wfrpWs',
    bs: 'wfrpBs',
    s: 'wfrpS',
    t: 'wfrpT',
    i: 'wfrpI',
    ag: 'wfrpAg',
    dex: 'wfrpDex',
    int: 'wfrpInt',
    wp: 'wfrpWp',
    fel: 'wfrpFel',
} as const satisfies Record<CharacteristicKey, string>;
