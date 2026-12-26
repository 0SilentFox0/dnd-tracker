import { RULE_GROUP_IDS, type RulesGroup } from './groups';

import type { RulesSection, SectionMap } from '@/lib/utils/rules/sections';

export const FALLBACK_GROUP: RulesGroup = 'advanced';

export const groupOf = (section: RulesSection | undefined): RulesGroup =>
    section?.group ?? FALLBACK_GROUP;

export const subgroupOf = (key: string, section: RulesSection | undefined) =>
    section?.subgroup ?? key;

export function groupSectionKeys(
    keys: readonly string[],
    sections: SectionMap
): { group: RulesGroup; keys: string[] }[] {
    return RULE_GROUP_IDS.map((group) => ({
        group,
        keys: keys
            .filter((key) => groupOf(sections[key]) === group)
            .sort(
                (a, b) =>
                    Number(!!sections[a]?.last) - Number(!!sections[b]?.last)
            ),
    })).filter(({ keys: inGroup }) => inGroup.length > 0);
}
