import { type BookSection, sectionOf } from './types';

import type { Translator } from '@/lib/i18n/translate/translator';
import { groupSectionKeys } from '@/lib/utils/rules/builder/section-groups';
import { settingRows } from '@/lib/utils/rules/builder/setting-rows';
import { sectionsOfSystem } from '@/lib/utils/rules/section-registry';

/** Told by their own book sections, or not by numbers */
const ELSEWHERE = new Set([
    'customMechanics',
    'scales',
    'conditions',
    'magicLayers',
]);

const ruleLabels = (t: Translator) =>
    Object.assign((key: string) => t(`rules.${key}`), {
        has: (key: string) => t.has(`rules.${key}`),
    });

export const settingsSection: BookSection = ({ t, rules }) => {
    const all = sectionsOfSystem(rules.system);

    const shown = Object.keys(all).filter(
        (key) =>
            all[key].mechanic && !all[key].playerHidden && !ELSEWHERE.has(key)
    );

    const sections = Object.fromEntries(
        groupSectionKeys(shown, all)
            .flatMap(({ keys }) => keys)
            .map((key) => [key, all[key]])
    );

    const entries = settingRows(rules, sections, ruleLabels(t)).flatMap(
        ({ section, rows }) => {
            // a switched off rule is not listed: the book tells what the table plays by
            const lines = rows
                .filter((row) => !row.inactive && row.value !== false)
                .map(({ label, value }) =>
                    value === true ? label : `${label}: ${value}`
                );

            const ns = all[section].labels;

            return lines.length > 0
                ? [
                      {
                          title: t(
                              ns
                                  ? `${ns}.label`
                                  : `rules.mechanics.${section}.label`
                          ),
                          lines,
                      },
                  ]
                : [];
        }
    );

    const view = sectionOf(t, 'settings', entries);

    return view && { ...view, collapsed: true };
};
