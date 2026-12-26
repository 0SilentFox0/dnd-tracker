import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    fail,
    type SpellTargetResolution,
} from '@/lib/utils/battle/spell/targeting/types';
import { spellBlockedBy } from '@/lib/utils/battle/spell/zones/missile';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

/** Drops creatures a `blocksSpells` zone shuts the spell out of */
export function withoutWarded(
    res: SpellTargetResolution,
    ps: readonly BattleParticipant[],
    caster: BattleParticipant,
    level: number,
    map: BattleMapConfig | null | undefined
): SpellTargetResolution {
    if (!res.ok || !map?.spellZones) return res;

    const targetIds = res.targetIds.filter((id) => {
        const target = ps.find((p) => p.basicInfo.id === id);

        return (
            !target ||
            id === caster.basicInfo.id ||
            !spellBlockedBy(map, caster, target, level)
        );
    });

    if (targetIds.length === res.targetIds.length) return res;

    if (targetIds.length === 0)
        return fail(textRef('battleActions.spell.target.warded'));

    return { ...res, targetIds };
}
