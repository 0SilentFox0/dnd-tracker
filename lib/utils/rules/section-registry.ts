import { CORE_SECTIONS } from './core-sections';
import { SECTION_DEFAULTS } from './defaults';
import type { Ruleset } from './section-shapes';
import {
    defaultsOf,
    mergeContributions,
    type SectionMap,
    type SectionsContribution,
    sectionsOf,
} from './sections';

import {
    type Composition,
    composition,
    type CompositionIssue,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import {
    CompositionError,
    validateComposition,
} from '@/lib/utils/rules/systems/composition/compose';
import { SECTION_CONTRIBUTIONS } from '@/lib/utils/rules/systems/sections';

export const sectionsOfComposition = (c: Composition): SectionMap =>
    sectionsOf(c, SECTION_CONTRIBUTIONS, CORE_SECTIONS);

export const sectionsOfSystem = (system: SystemSelection): SectionMap =>
    sectionsOfComposition(composition(system));

/** Every registered section regardless of the active composition (transitional: readers still see the full Ruleset) */
export const allSections = (): SectionMap =>
    mergeContributions([
        { id: 'core', contribution: CORE_SECTIONS },
        ...Object.entries(SECTION_CONTRIBUTIONS).map(([id, contribution]) => ({
            id,
            contribution,
        })),
    ]);

export const ALL_SECTIONS: SectionMap = allSections();

export function validateSections(
    c: Composition,
    contributions: Readonly<
        Record<string, SectionsContribution>
    > = SECTION_CONTRIBUTIONS
): CompositionIssue[] {
    try {
        sectionsOf(c, contributions, CORE_SECTIONS);

        return [];
    } catch (e) {
        if (e instanceof CompositionError)
            return [{ code: 'sectionCollision', detail: e.message }];

        throw e;
    }
}

/** One check for server, campaign creation and `template validate`: composition rules, then section collisions */
export function systemIssues(system: SystemSelection): CompositionIssue[] {
    const issues = validateComposition(system);

    return issues.length > 0 ? issues : validateSections(composition(system));
}

/** Full defaults: core defaults plus the default of every section from the registry (system-owned sections such as advancement) */
export const defaultRulesFor = (system: SystemSelection): Ruleset => {
    const sectionDefaults: Record<string, object> = SECTION_DEFAULTS;

    const rules: Record<string, unknown> = {
        ...SECTION_DEFAULTS,
        ...Object.fromEntries(
            Object.entries(ALL_SECTIONS).map(([name, section]) => [
                name,
                { ...defaultsOf(section), ...sectionDefaults[name] },
            ])
        ),
    };

    for (const [name, section] of Object.entries(sectionsOfSystem(system)))
        rules[name] = { ...(rules[name] as object), ...defaultsOf(section) };

    return { ...rules, system } as Ruleset;
};
