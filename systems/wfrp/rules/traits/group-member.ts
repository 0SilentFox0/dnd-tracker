import { targetHasTag } from './creature';
import { groupKey, inGroup, norm } from './creature-group';

import type { BattleParticipant } from '@/types/battle';

const OWN_KIND = norm('Own Kind');

const LIVING = norm('Living');

const NOT_LIVING = ['undead', 'construct', 'daemonic'];

export const isOwnKind = (group: string): boolean => norm(group) === OWN_KIND;

/** Does `other` belong to the group a trait of `bearer` names: "Own Kind" is the bearer's race or creature type, "Living" everyone but the undead, constructs and daemons */
export function isGroupMember(
    bearer: BattleParticipant,
    other: BattleParticipant,
    group: string
): boolean {
    if (isOwnKind(group))
        return [bearer.abilities.race, bearer.abilities.creatureType].some(
            (kind) => !!kind && inGroup(other, groupKey(kind))
        );

    return norm(group) === LIVING
        ? !NOT_LIVING.some((tag) => targetHasTag(other, tag))
        : inGroup(other, group);
}
