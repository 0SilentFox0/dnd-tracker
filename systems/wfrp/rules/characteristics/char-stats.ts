import { CHAR_STATS } from './char-stat-keys';
import { value } from './derive';
import {
    CHARACTERISTIC_KEYS,
    type Characteristics,
} from './keys';

import { collectStatDeltas } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** Folds timed and talent `modifyStat` deltas into the base values; unchanged input is returned as is */
export function withCharMods(
    c: Characteristics,
    ps: BattleParticipant[],
    id: string | undefined
): Characteristics {
    if (id === undefined) return c;

    let base: Characteristics['base'] | undefined;

    const deltas = collectStatDeltas(
        ps,
        id,
        CHARACTERISTIC_KEYS.map((k) => CHAR_STATS[k])
    );

    if (deltas.size === 0) return c;

    for (const k of CHARACTERISTIC_KEYS) {
        const d = deltas.get(CHAR_STATS[k]);

        if (!d) continue;

        const own = value(c, k);

        const folded = Math.floor(own + d.flat + (own * d.percent) / 100);

        const delta =
            (d.atLeast === undefined ? folded : Math.max(folded, d.atLeast)) -
            own;

        if (delta === 0) continue;

        base ??= { ...c.base };
        base[k] += delta;
    }

    if (!base) return c;

    const { talentStats: _folded, ...rest } = c;

    const fortune = c.talentStats?.fortune;

    return { ...rest, base, ...(fortune && { talentStats: { fortune } }) };
}
