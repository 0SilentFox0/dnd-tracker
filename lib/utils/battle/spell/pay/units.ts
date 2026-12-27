import { COPY_PREFIX, spellUseKey,splitCopy } from './keys';
import { chargePoolOf } from './use-pool';

import { ParticipantSourceType } from '@/lib/constants/battle';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';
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

/** Under `system` a hero's mark only adds health on a shortfall: slots still pay */
export const replacesSlots = (pay: MagicPayment | undefined): boolean =>
    !!pay && pay !== 'system';

/** A hero whose slot effects go to something else than slots; creatures always have slots */
export const paysWithoutSlots = (p: BattleParticipant): boolean =>
    replacesSlots(p.spellcasting.layer?.pay) &&
    p.basicInfo.sourceType !== ParticipantSourceType.UNIT;

export function spellUnits(
    p: BattleParticipant,
    layers: MagicLayersRules
): SpellUnit[] {
    const { layer } = p.spellcasting;

    if (layer?.pay === 'copies')
        return Object.entries(p.battleData.pools ?? {}).flatMap(
            ([key, pool]) => {
                if (!key.startsWith(COPY_PREFIX)) return [];

                return [
                    { key, pool, ...splitCopy(key.slice(COPY_PREFIX.length)) },
                ];
            }
        );

    if (layer?.pay !== 'charges') return [];

    return Object.entries(layer.spells ?? {}).flatMap(
        ([spellId, { level }]) => {
            const key = spellUseKey(spellId);

            const pool = chargePoolOf(p, layers, spellId, level);

            return level > 0 && pool.max > 0
                ? [{ key, pool, level, spellId }]
                : [];
        }
    );
}
