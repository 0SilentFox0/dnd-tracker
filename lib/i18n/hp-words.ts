import type { Locale } from './config';
import { isTree, type Tree } from './deep-merge';
import words from './hp-words.json';
import type { SystemScopeInput } from './system-scope';

import { metaOf, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export type HpRules = readonly (readonly string[])[];

export function hpRulesOf(
    system: SystemScopeInput | null,
    locale: Locale
): HpRules | null {
    const meta = system?.key
        ? (metaOf(system.key) as SystemMeta | undefined)
        : undefined;

    const word = meta?.i18n.hpWords;

    return word ? words[word][locale] : null;
}

/** Catalog texts say "HP"; a system that calls hit points otherwise rewrites them when they load, so stored log keys follow too. */
export function withHpWords(messages: Tree, rules: HpRules): Tree {
    const compiled = rules.map(
        ([pattern, to]) => [new RegExp(pattern as string, 'g'), to as string] as const
    );

    const rewrite = (value: unknown): unknown => {
        if (typeof value === 'string')
            return compiled.reduce(
                (text, [pattern, to]) => text.replace(pattern, to),
                value
            );

        return isTree(value)
            ? Object.fromEntries(
                  Object.entries(value).map(([key, v]) => [key, rewrite(v)])
              )
            : value;
    };

    return rewrite(messages) as Tree;
}
