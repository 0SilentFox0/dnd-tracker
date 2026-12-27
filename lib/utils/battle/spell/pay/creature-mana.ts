import { ParticipantSourceType } from '@/lib/constants/battle';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

/** A caption over `spellSlots.universal` in a campaign on mana; a statblock has no such counter */
export function creatureMana(
    p: BattleParticipant,
    rules: Partial<Pick<Ruleset, 'magicLayers'>>
): { percent: number; uses: number } | null {
    const slot = p.spellcasting?.spellSlots?.universal;

    if (
        rules.magicLayers?.payment !== 'mana' ||
        p.basicInfo.sourceType !== ParticipantSourceType.UNIT ||
        !slot ||
        slot.max <= 0
    )
        return null;

    return {
        percent: Math.round((100 * slot.current) / slot.max),
        uses: slot.max,
    };
}
