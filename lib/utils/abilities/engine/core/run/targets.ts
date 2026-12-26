import { eventActorId, eventTargetIds } from './events';

import {
    findParticipant,
    isActive,
    isDormant,
    isTargetable,
} from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityTarget } from '@/lib/utils/abilities/schema';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { nearestTo } from '@/lib/utils/battle/grid/nearest';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import { modeSees } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function resolveTargetIds(
    target: AbilityTarget | undefined,
    ownerId: string,
    event: AbilityEvent,
    ps: BattleParticipant[],
    {
        map,
        ability,
        rules,
    }: {
        map?: BattleMapConfig | null;
        ability?: Pick<ResolvedAbility, 'grantedBy'>;
        rules: Pick<Ruleset, 'system'>;
    }
): string[] {
    const owner = findParticipant(ps, ownerId);

    if (!owner) return [];

    const side = owner.basicInfo.side;

    const targetableInPlay = (p: BattleParticipant) =>
        isTargetable(p) && !isDormant(p) && canInteract(owner, p);

    const reachable = (p: BattleParticipant) =>
        targetableInPlay(p) &&
        (p.basicInfo.side === side ||
            (modeSees(map, owner, p, cellFeetOf(rules), ps) &&
                wallsAllowSight(map, owner, p, cellFeetOf(rules))));

    switch (target ?? 'self') {
        case 'self':
            return [ownerId];
        case 'eventTarget':
            return eventTargetIds(event);
        case 'eventActor': {
            const actor = eventActorId(event);

            return actor ? [actor] : [];
        }
        case 'grantSource': {
            const caster = findParticipant(
                ps,
                ability?.grantedBy?.casterId ?? ''
            );

            return caster && isActive(caster) ? [caster.basicInfo.id] : [];
        }
        case 'otherEnemy': {
            const taken = eventTargetIds(event);

            const others = ps.filter(
                (p) =>
                    p.basicInfo.side !== side &&
                    !taken.includes(p.basicInfo.id) &&
                    reachable(p)
            );

            const from = findParticipant(ps, taken[0] ?? '');

            const pick = from
                ? nearestTo(from, others, gridOf(map))
                : others[0];

            return pick ? [pick.basicInfo.id] : [];
        }
        case 'allAllies':
        case 'nearbyAllies':
            return ps
                .filter((p) => targetableInPlay(p) && p.basicInfo.side === side)
                .map((p) => p.basicInfo.id);
        case 'allEnemies':
        case 'nearbyEnemies':
            return ps
                .filter((p) => reachable(p) && p.basicInfo.side !== side)
                .map((p) => p.basicInfo.id);
        case 'everyone':
            return ps.filter(reachable).map((p) => p.basicInfo.id);
    }
}
