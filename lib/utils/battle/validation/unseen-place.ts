import { textRef } from '@/lib/i18n/translate/text-ref';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { occupiesCells } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import {
    canInteract,
    isOffMap,
} from '@/lib/utils/battle/participant/presence/off-map';
import { isBlindTarget } from '@/lib/utils/battle/vision/invisible';
import { isDimmed } from '@/lib/utils/battle/vision/lit-sees';
import { LIGHT_TEXTS } from '@/lib/utils/battle/vision/texts';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, BattleMapState } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export const IN_FOG = textRef('battleWizards.spell.cast.inFog');

export const OUT_OF_SIGHT = textRef(LIGHT_TEXTS.targetOutOfSight);

interface PlayerScene {
    map?: BattleMapConfig | null;
    mapState?: BattleMapState;
    participants: BattleParticipant[];
    isDM: boolean;
}

/** Why a picker does not offer such an enemy: `unseenTargetIds` as a player's client can tell it, the scene comes without its position. */
export function unseenPlaceReason(
    { map, mapState, participants, isDM }: PlayerScene,
    actor: BattleParticipant,
    target: BattleParticipant
): LogLine | null {
    if (
        isDM ||
        !map ||
        target.battleData.position ||
        // all fighters get their cells at once: without the actor's nobody is placed yet
        !actor.battleData.position ||
        !occupiesCells(target) ||
        !isHostile(map, actor, target) ||
        (isOffMap(actor) && canInteract(actor, target)) ||
        isBlindTarget(actor, target, participants)
    )
        return null;

    if (fogModeOf({ map, fog: mapState?.fog }) !== 'off') return IN_FOG;

    // on a bright map nothing hides an enemy, it found no room to stand
    return isDimmed(map) || hasMapMode(map) ? OUT_OF_SIGHT : null;
}
