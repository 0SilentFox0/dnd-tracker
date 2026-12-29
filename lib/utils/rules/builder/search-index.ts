import type { RulesGroup } from './groups';
import { groupOf, subgroupOf } from './section-groups';

import type { SectionMap } from '@/lib/utils/rules/sections';

export interface RulesSearchEntry {
    key: string;
    group: RulesGroup;
    subgroup: string;
    label: string;
    description: string;
    keywords?: string;
    /** Tab of the section the result opens */
    tab?: 'scales';
}

/** Texts come from the caller: translation happens at the UI boundary */
export function buildRulesIndex(
    sections: SectionMap,
    keys: readonly string[],
    text: (key: string, part: 'label' | 'description') => string,
    keywordsOf?: (key: string) => string | undefined
): RulesSearchEntry[] {
    return keys.map((key) => ({
        key,
        group: groupOf(sections[key]),
        subgroup: subgroupOf(key, sections[key]),
        label: text(key, 'label'),
        description: text(key, 'description'),
        keywords: keywordsOf?.(key),
    }));
}

/** One entry per scale, placed where the section that edits scales is */
export function scaleSearchEntries(
    index: readonly RulesSearchEntry[],
    scales: ReadonlyArray<{ id: string; label: string; keywords?: string }>,
    description: string
): RulesSearchEntry[] {
    const host = index.find((entry) => entry.key === 'customMechanics');

    if (!host) return [];

    return scales.map(({ id, label, keywords }) => ({
        key: `scale:${id}`,
        group: host.group,
        subgroup: host.subgroup,
        tab: 'scales',
        label,
        description,
        keywords,
    }));
}

const norm = (value: string) => value.toLocaleLowerCase().trim();

export function searchRules<
    Entry extends Pick<
        RulesSearchEntry,
        'label' | 'description' | 'keywords'
    >,
>(index: readonly Entry[], query: string): Entry[] {
    const words = norm(query).split(/\s+/).filter(Boolean);

    if (words.length === 0) return [...index];

    return index.filter((entry) => {
        const haystack = norm(
            `${entry.label} ${entry.description} ${entry.keywords ?? ''}`
        );

        return words.every((word) => haystack.includes(word));
    });
}
