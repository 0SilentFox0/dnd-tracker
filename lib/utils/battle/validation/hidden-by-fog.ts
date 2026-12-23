import { textRef } from '@/lib/i18n/text-ref';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { occupiesCells } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract, isOffMap } from '@/lib/utils/battle/participant/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, BattleMapState } from '@/types/battle-grid';

/** Why a picker does not offer such an enemy */
export const IN_FOG = textRef('battleWizards.spell.cast.inFog');

interface PlayerScene {
    map?: BattleMapConfig | null;
    mapState?: BattleMapState;
    isDM: boolean;
}

/** `unseenTargetIds` as a player's client can tell it: the scene comes without the position of an enemy in the fog. */
export function hiddenByFog(
    { map, mapState, isDM }: PlayerScene,
    caster: BattleParticipant,
    target: BattleParticipant
): boolean {
    if (isDM || !map || fogModeOf({ map, fog: mapState?.fog }) === 'off')
        return false;

    return (
        !target.battleData.position &&
        // all fighters get their cells at once: without the caster's nobody is placed yet
        !!caster.battleData.position &&
        occupiesCells(target) &&
        isHostile(map, caster, target) &&
        !(isOffMap(caster) && canInteract(caster, target))
    );
}
