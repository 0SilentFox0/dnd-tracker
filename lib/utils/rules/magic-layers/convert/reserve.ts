import type { Refill, Reserve, ReserveUnit } from './types';

import { slotRows } from '@/lib/utils/battle/spell/pay/add-slots';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { spellUnits } from '@/lib/utils/battle/spell/pay/units';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityPool, BattleParticipant } from '@/types/battle';

/** What a level weighs when a reserve is converted: the price of the side that has mana */
export function unitPrices(before: Ruleset, after: Ruleset): readonly number[] {
    const mana = [after, before]
        .map(layersInForce)
        .find((l) => l.payment === 'mana');

    return byRank(after, MAGIC_LAYERS_DEFAULTS).prices.map(
        (price, i) => mana?.prices[i] || price
    );
}

const refillOf = ({ rest, regain }: AbilityPool): Refill => ({
    rest,
    ...(regain && { regain }),
});

const unitsOf = (
    kind: 'slots' | 'copies' | 'charges',
    units: ReserveUnit[]
): Reserve => (units.length > 0 ? { kind, units } : { kind: 'none' });

/** The reserve a built participant keeps on the sheet; `volatile` pools are not kept */
export function reserveOf(
    p: BattleParticipant,
    rules: Ruleset,
    prices: readonly number[]
): Reserve {
    const layers = layersInForce(rules);

    const valueOf = (level: number) => prices[level - 1] ?? 0;

    if (layers.payment === 'system')
        return unitsOf(
            'slots',
            slotRows(p.spellcasting.spellSlots)
                .filter((r) => r.max > 0)
                .map((r) => ({
                    ...r,
                    value: valueOf(r.level),
                    ...(castResourceOf(rules, p, null)?.poolLabel?.(r.key) && {
                        apart: true,
                    }),
                }))
        );

    if (layers.payment === 'mana') {
        const pool = p.battleData.pools?.[MANA_KEY];

        return pool && !pool.volatile
            ? { kind: 'mana', max: pool.max, refill: refillOf(pool) }
            : { kind: 'none' };
    }

    if (layers.payment !== 'copies' && layers.payment !== 'charges')
        return { kind: 'none' };

    const units: ReserveUnit[] = spellUnits(p, layers)
        .filter((u) => !u.pool.volatile)
        .map(({ key, level, pool }) => ({
            key,
            level,
            value: valueOf(level),
            max: pool.max,
            refill: refillOf(pool),
        }));

    if (layers.payment === 'charges') return unitsOf('charges', units);

    for (const [at, places] of Object.entries(
        p.spellcasting.layer?.places ?? {}
    )) {
        const level = Number(at);

        const free =
            places -
            units.reduce((n, u) => n + (u.level === level ? u.max : 0), 0);

        if (free > 0)
            units.push({
                key: null,
                level,
                value: valueOf(level),
                max: free,
            });
    }

    return unitsOf('copies', units);
}
