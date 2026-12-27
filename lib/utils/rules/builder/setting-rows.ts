import type { SectionMap } from '@/lib/utils/rules/sections';

export interface EffectRow {
    key: string;
    label: string;
    value: boolean | number;
    inactive: boolean;
}

interface RuleLabels {
    (key: string): string;
    has(key: string): boolean;
}

/** Current on/off and numeric values of the given sections; string items are skipped (their labels need option texts); with `enabled: false` the other items are inactive. `t` reads the `rules` namespace */
export function settingRows(data: object, sections: SectionMap, t: RuleLabels) {
    return Object.entries(sections)
        .map(([section, { items }]) => {
            const bucket: unknown = Reflect.get(data, section);

            const values =
                typeof bucket === 'object' && bucket !== null ? bucket : {};

            const off = Reflect.get(values, 'enabled') === false;

            const rows: EffectRow[] = Object.keys(items).flatMap((item) => {
                const value: unknown = Reflect.get(values, item);

                const key = `sections.${section}.${item}`;

                return (typeof value === 'boolean' ||
                    typeof value === 'number') &&
                    t.has(key)
                    ? [
                          {
                              key,
                              label: t(key),
                              value,
                              inactive: off && item !== 'enabled',
                          },
                      ]
                    : [];
            });

            return { section, rows };
        })
        .filter(({ rows }) => rows.length > 0);
}
