import { MANA_KEY } from './keys';

import { clamp } from '@/lib/utils/common/clamp';
import { MAX_MANA } from '@/lib/utils/rules/magic-layers/defaults';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export const slotRows = (
    slots: BattleParticipant['spellcasting']['spellSlots']
) =>
    Object.entries(slots).map(([key, s]) => ({
        key,
        level: s.level ?? Number(key),
        max: s.max,
    }));

export const topSlotLevel = (
    slots: BattleParticipant['spellcasting']['spellSlots']
) => Math.max(0, ...slotRows(slots).map((r) => r.level));

/** The one payment that still reads or keeps the slots */
export const keepsSlots = (pay: CastLayer['pay']) => pay === 'system';

/** A bonus of slots: slots where they are kept, their price on a maximum of mana taken from the table */
export function addSlots(
    p: BattleParticipant,
    levels: readonly number[],
    flat: number
): BattleParticipant {
    const { layer } = p.spellcasting;

    if (!layer || keepsSlots(layer.pay)) {
        const slots = { ...p.spellcasting.spellSlots };

        for (const level of levels) {
            const s = slots[String(level)] ?? { max: 0, current: 0 };

            slots[String(level)] = {
                max: s.max + flat,
                current: s.current + flat,
            };
        }

        return {
            ...p,
            spellcasting: { ...p.spellcasting, spellSlots: slots },
        };
    }

    if (!layer.tabled) return p;

    const price = levels.reduce(
        (sum, level) => sum + (layer.prices[level - 1] ?? 0),
        0
    );

    const pool = p.battleData.pools?.[MANA_KEY] ?? {
        label: '',
        max: 0,
        rest: 'long' as const,
    };

    const max = clamp(pool.max + price * flat, 0, MAX_MANA);

    if (max === 0 && !p.battleData.pools?.[MANA_KEY]) return p;

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            layer: {
                ...layer,
                top: flat > 0 ? Math.max(layer.top, ...levels) : layer.top,
            },
        },
        battleData: {
            ...p.battleData,
            pools: { ...p.battleData.pools, [MANA_KEY]: { ...pool, max } },
        },
    };
}
