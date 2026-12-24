import {
    legendaryAbilities,
    legendaryBadge,
    legendaryBlocker,
    legendaryCostOf,
    spendLegendary,
} from '@/lib/utils/battle/actions/legendary-options';
import type { OffTurnActionRules } from '@/lib/utils/rules/systems/types';
import type { ResolvedAbility } from '@/types/abilities';

const costOf = (ability?: ResolvedAbility) =>
    ability ? legendaryCostOf(ability) : 1;

export const D20_OFF_TURN_ACTIONS: OffTurnActionRules = {
    abilities: legendaryAbilities,
    blocker: (p, current, ability) =>
        legendaryBlocker(p, current, costOf(ability)),
    spend: (p, ability) => spendLegendary(p, costOf(ability)),
    badge: legendaryBadge,
};
