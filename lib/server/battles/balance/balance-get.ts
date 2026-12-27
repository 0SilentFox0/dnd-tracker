import { loadCharacterBalanceStats } from './character-stats';

import { loadUnitLibraryStats } from '@/lib/server/battles/balance/unit-library';
import { heroMember } from '@/lib/utils/battle/balance';
import { paceOf } from '@/lib/utils/battle/balance/pace';
import type { Ruleset } from '@/lib/utils/rules';
import type { EntityStats, UnitEntityStats } from '@/types/battle/setup';

export async function getBalancePayload(campaignId: string, rules: Ruleset) {
    const characters = await loadCharacterBalanceStats(
        campaignId,
        undefined,
        rules
    );

    const characterStats: Record<string, EntityStats> = {};

    for (const { character, stats } of characters) {
        characterStats[character.id] = {
            ...heroMember(stats),
            kpi: Math.round(stats.kpi * 100) / 100,
            dprBreakdown: stats.dprBreakdown,
        };
    }

    const unitStats: Record<string, UnitEntityStats> = {};

    for (const u of await loadUnitLibraryStats(campaignId, rules)) {
        unitStats[u.unitId] = {
            dpr: u.dpr,
            hp: u.hp,
            kpi: Math.round(u.kpi * 100) / 100,
            name: u.name,
            level: u.level,
            raceId: u.raceId,
            ac: u.ac,
            attackBonus: u.attackBonus,
            damageKey: u.damageKey,
            resist: u.resist,
            spell: u.spell,
            summon: u.summon,
            strikes: u.strikes,
            cr: u.cr,
            xp: u.xp,
        };
    }

    const pace = paceOf(rules);

    return {
        characterStats,
        unitStats,
        ...((pace.heroes !== 1 || pace.units !== 1) && { pace }),
    };
}
