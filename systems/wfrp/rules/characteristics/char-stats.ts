import { value } from './derive';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
} from './keys';

import { statWithModifiers } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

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

/** Folds timed and talent `modifyStat` deltas into the base values; unchanged input is returned as is */
export function withCharMods(
    c: Characteristics,
    ps: BattleParticipant[],
    id: string | undefined
): Characteristics {
    if (id === undefined) return c;

    let base: Characteristics['base'] | undefined;

    for (const k of CHARACTERISTIC_KEYS) {
        const own = value(c, k);

        const delta = statWithModifiers(ps, id, CHAR_STATS[k], own) - own;

        if (delta === 0) continue;

        base ??= { ...c.base };
        base[k] += delta;
    }

    return base ? { ...c, base } : c;
}
