'use client';

import { CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export interface Abbreviations {
    abilities: readonly (typeof CORE_ABILITY_SCORES)[number]['key'][];
    stats: readonly ('hitPoints' | 'armorClass' | 'spellSaveDC')[];
}

/** The short names the rules of a campaign use; undefined while the system is unknown */
export function useCampaignAbbreviations(
    campaignId: string
): Abbreviations | undefined {
    const system = useCampaignSystemSelection(campaignId);

    if (!system) return undefined;

    const { base, modules } = composition(system);

    // meta only: the header is on every page and must not pull the rule systems
    const omitted = new Set(
        (SYSTEM_META as readonly SystemMeta[])
            .filter((m) => m.module === base || modules.includes(m.module))
            .flatMap((m) => m.omitsStats ?? [])
    );

    const abilities = CORE_ABILITY_SCORES.map(({ key }) => key).filter(
        (key) => !omitted.has(key)
    );

    // without the six scores the short HP, AC and spell DC are not words of these rules either
    return {
        abilities,
        stats: abilities.length
            ? ['hitPoints', 'armorClass', 'spellSaveDC']
            : [],
    };
}
