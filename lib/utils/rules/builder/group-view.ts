import { type RulesGroup } from './groups';
import { groupOf, groupSectionKeys, subgroupOf } from './section-groups';

import type { RuleDependency, SectionMap } from '@/lib/utils/rules/sections';

export interface SubgroupView {
    id: string;
    sectionKeys: string[];
}

export interface GroupView {
    group: RulesGroup;
    subgroups: SubgroupView[];
    ruleCount: number;
}

export function buildGroupViews(
    keys: readonly string[],
    sections: SectionMap
): GroupView[] {
    return groupSectionKeys(keys, sections).map(({ group, keys: inGroup }) => {
        const subgroups = new Map<string, string[]>();

        for (const key of inGroup) {
            const id = subgroupOf(key, sections[key]);

            subgroups.set(id, [...(subgroups.get(id) ?? []), key]);
        }

        return {
            group,
            subgroups: [...subgroups].map(([id, sectionKeys]) => ({
                id,
                sectionKeys,
            })),
            ruleCount: inGroup.reduce(
                (sum, key) =>
                    sum + Object.keys(sections[key]?.items ?? {}).length,
                0
            ),
        };
    });
}

export const sectionLocation = (
    key: string,
    sections: SectionMap
): { group: RulesGroup; subgroup: string } => ({
    group: groupOf(sections[key]),
    subgroup: subgroupOf(key, sections[key]),
});

export interface UnmetDependency {
    path: string;
    needs: RuleDependency;
}

export const valueAt = (data: object, path: string): unknown => {
    const [section = '', item = ''] = path.split('.');

    const bucket: unknown = Reflect.get(data, section);

    return typeof bucket === 'object' && bucket
        ? Reflect.get(bucket, item)
        : undefined;
};

/** Items of the given sections whose `dependsOn` rules do not hold in `data`; a dependency on a missing section counts as unmet */
export function unmetDependencies(
    sectionKeys: readonly string[],
    sections: SectionMap,
    data: object
): UnmetDependency[] {
    return sectionKeys.flatMap((key) =>
        Object.entries(sections[key]?.items ?? {}).flatMap(([item, def]) =>
            (def.dependsOn ?? [])
                .filter(
                    (dep) => valueAt(data, dep.path) !== (dep.equals ?? true)
                )
                .map((needs) => ({ path: `${key}.${item}`, needs }))
        )
    );
}
