import { copyKey, spellUseKey } from './keys';
import { usePool } from './use-pool';

import { ParticipantSourceType } from '@/lib/constants/battle';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { AbilityPool, BattleParticipant } from '@/types/battle';

/** One spell's copies or charges: what a "slot" is worth where slots do not pay */
export interface SpellUnit {
    key: string;
    spellId: string;
    /** Level of the copy, or of the charged spell */
    level: number;
    pool: AbilityPool;
}

/** A hero whose slot effects go to something else than slots; creatures always have slots */
export const paysWithoutSlots = (p: BattleParticipant): boolean =>
    !!p.spellcasting.layer &&
    p.spellcasting.layer.pay !== 'system' &&
    p.basicInfo.sourceType !== ParticipantSourceType.UNIT;

const COPY_PREFIX = copyKey(0, '').slice(0, -'0:'.length);

export function spellUnits(
    p: BattleParticipant,
    layers: MagicLayersRules
): SpellUnit[] {
    const { layer } = p.spellcasting;

    if (layer?.pay === 'copies')
        return Object.entries(p.battleData.pools ?? {}).flatMap(
            ([key, pool]) => {
                if (!key.startsWith(COPY_PREFIX)) return [];

                const [level, ...id] = key.slice(COPY_PREFIX.length).split(':');

                return [
                    { key, pool, level: Number(level), spellId: id.join(':') },
                ];
            }
        );

    if (layer?.pay !== 'charges') return [];

    return Object.entries(layer.spells ?? {}).flatMap(
        ([spellId, { level }]) => {
            // not a hook, the name of the contract only looks like one
             
            const key = spellUseKey(spellId);

            const pool = p.battleData.pools?.[key] ?? usePool(layers, level);

            return level > 0 && pool.max > 0
                ? [{ key, pool, level, spellId }]
                : [];
        }
    );
}
