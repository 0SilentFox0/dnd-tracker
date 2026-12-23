import { CombatStatus } from '@/lib/constants/battle';
import {
    fogHiddenForPlayers,
    fogModeOf,
} from '@/lib/utils/battle/fog/participant-visibility';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { canInteract, isOffMap } from '@/lib/utils/battle/participant/off-map';
import { fogContextOf } from '@/lib/utils/battle/pipeline/battle-response';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { BattleParticipant } from '@/types/battle';

const NONE: ReadonlySet<string> = new Set();

// the fog hides every fallen token, but a body lying in sight is still a target
const asStanding = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, status: CombatStatus.ACTIVE },
});

/** Enemies of `actor` that the fog hides from the players: a target a player picks by id is looked up without them, as if they were not in the battle. */
export function unseenTargetIds(
    ctx: Pick<BattleMutationContext, 'isDM' | 'meta'>,
    participants: BattleParticipant[],
    actor: BattleParticipant
): ReadonlySet<string> {
    const fog = fogContextOf(ctx.meta);

    if (ctx.isDM || !fog.map || fogModeOf(fog) === 'off') return NONE;

    const isEnemy = (p: BattleParticipant) => isHostile(fog.map, actor, p);

    const hidden = fogHiddenForPlayers(
        fog,
        participants.map((p) =>
            isFallen(p) && isEnemy(p) ? asStanding(p) : p
        )
    );

    // off the map the rules of `canInteract` decide, not the fog
    const offMap = (p: BattleParticipant) =>
        isOffMap(p) || (isOffMap(actor) && canInteract(actor, p));

    return new Set(
        participants
            .filter(
                (p) => hidden.has(p.basicInfo.id) && isEnemy(p) && !offMap(p)
            )
            .map((p) => p.basicInfo.id)
    );
}
