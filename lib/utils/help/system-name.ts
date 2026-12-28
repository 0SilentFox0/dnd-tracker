import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import type { Translator } from '@/lib/i18n/translate/translator';
import { helpSystemOf } from '@/lib/onboarding/help';

/** `terms` translates `gameTerms`; `undefined` for a core article */
export function helpSystemName(
    slug: string,
    terms: Translator
): string | undefined {
    const meta = helpSystemOf(slug);

    if (!meta) return undefined;

    const system = ruleSystemLabelKey(meta.keys[0]);

    return terms(terms.has(system) ? system : `module.${meta.module}.name`);
}
