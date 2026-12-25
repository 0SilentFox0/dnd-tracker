'use client';

import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { statsInComposition } from '@/lib/utils/abilities/editor';
import { hasSaves } from '@/lib/utils/rules/saves';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { composition } from '@/lib/utils/rules/systems/catalog';

export interface Abbreviations {
    abilities: readonly (typeof CORE_ABILITY_SCORES)[number]['key'][];
    stats: readonly ('hitPoints' | 'armorClass' | 'spellSaveDC')[];
}

/** The short names the rules of a campaign use; undefined until the rules load */
export function useCampaignAbbreviations(
    campaignId: string
): Abbreviations | undefined {
    const system = useCampaignRules(campaignId).data?.system;

    if (!system) return undefined;

    const def = ruleSystemOf({ system });

    const stats = new Set<string>(statsInComposition(composition(system)));

    return {
        abilities: CORE_ABILITY_SCORES.map(({ key }) => key).filter((key) =>
            stats.has(key)
        ),
        stats: [
            // a system that renames hit points has no short name of them to explain
            ...(def.progression.hpLabel.prefix ? [] : ['hitPoints' as const]),
            'armorClass',
            ...(def.spells && hasSaves({ system })
                ? ['spellSaveDC' as const]
                : []),
        ],
    };
}
