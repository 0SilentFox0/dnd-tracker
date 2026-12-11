import type { AbilityVariables } from './variables';

import { CombatStatus } from '@/lib/constants/battle';

const TIERS = { basic: 1, advanced: 2, expert: 3 } as const;

const WARCRY_LEVEL_ID = /^warcries-(basic|advanced|expert)$/;

/** Variables that read the scene or the participant's learned skill lines rather than one stat block. */
export const BATTLE_VARIABLES: AbilityVariables = {
    // 0 when the scene is unknown (formula evaluated without participants)
    allies_on_field: (p, ps) =>
        (ps ?? []).filter(
            (o) =>
                o.basicInfo.id !== p.basicInfo.id &&
                o.basicInfo.side === p.basicInfo.side &&
                o.combatStats.status === CombatStatus.ACTIVE
        ).length,
    // Highest learned level (1-3) of the branch whose level skills carry the `warcries-<level>` ids, 0 without it
    warcry_power: (p) =>
        Math.max(
            0,
            ...(p.battleData.resolvedAbilities ?? []).map((a) => {
                const level = WARCRY_LEVEL_ID.exec(a.id)?.[1] as
                    | keyof typeof TIERS
                    | undefined;

                return level ? TIERS[level] : 0;
            })
        ),
};
