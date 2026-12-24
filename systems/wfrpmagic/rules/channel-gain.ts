import { WfrpChannelGainSchema } from '@/systems/wfrp/rules/public';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import { CHANNEL_MAX_SL } from '@/systems/wfrpmagic/rules/constants';

import type { SpellPowerSource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

/** Soul Draw: every `perWounds` Wounds a spell deals bank 1 SL in the caster's channelling pool */
export function channelGainUpdate(
    spell: SpellPowerSource,
    wounds: number
): ((caster: BattleParticipant) => BattleParticipant) | undefined {
    for (const e of spell.definition.effects) {
        const parsed = WfrpChannelGainSchema.safeParse(e);

        if (!parsed.success) continue;

        const gain = Math.floor(wounds / parsed.data.perWounds);

        if (gain <= 0) return undefined;

        return (caster) =>
            withMagicState(caster, {
                channelledSl: Math.min(
                    CHANNEL_MAX_SL,
                    (magicState(caster).channelledSl ?? 0) + gain
                ),
            });
    }

    return undefined;
}
