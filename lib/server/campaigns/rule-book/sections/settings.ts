import { CORE_BOOKS } from './core-books';
import { type BookSection, sectionOf } from './types';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { groupSectionKeys } from '@/lib/utils/rules/builder/section-groups';
import { sectionsOfSystem } from '@/lib/utils/rules/section-registry';
import type { RulesSection } from '@/lib/utils/rules/sections';
import type { RuleCard } from '@/types/rule-book';

/** Told by their own book sections, or not by numbers */
export const ELSEWHERE: ReadonlySet<string> = new Set([
    'customMechanics',
    'scales',
    'conditions',
    'magicLayers',
]);

/** The section's card with the lines other modules added to it */
function cardOf(
    { t, rules }: Parameters<BookSection>[0],
    name: string,
    section: RulesSection
): RuleCard[] {
    const stored: unknown = Reflect.get(rules, name);

    const values = isRecord(stored) ? stored : {};

    const book = CORE_BOOKS[name] ?? section.book;

    const card = book?.(t, values, rules) ?? null;

    const lines = Object.entries(section.items).flatMap(
        ([item, { bookLine }]) => bookLine?.(t, values[item], rules) ?? []
    );

    if (!lines.length) return card ? [card] : [];

    if (card) return [{ ...card, steps: [...(card.steps ?? []), ...lines] }];

    const own = `ruleBook.core.titles.${name}`;

    const [gist, ...steps] = lines;

    return [
        {
            title: t.has(own)
                ? t(own)
                : t(
                      section.labels
                          ? `${section.labels}.label`
                          : `rules.mechanics.${name}.label`
                  ),
            gist,
            ...(steps.length > 0 && { steps }),
        },
    ];
}

export const settingsSection: BookSection = (ctx) => {
    const all = sectionsOfSystem(ctx.rules.system);

    const shown = Object.keys(all).filter(
        (key) =>
            all[key].mechanic && !all[key].playerHidden && !ELSEWHERE.has(key)
    );

    const cards = groupSectionKeys(shown, all)
        .flatMap(({ keys }) => keys)
        .flatMap((name) => cardOf(ctx, name, all[name]));

    return sectionOf(ctx.t, 'settings', cards);
};
