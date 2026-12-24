import { signed } from '@/lib/utils/common/format';
import { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

/** Sheet initiative range of the campaign system; a system without the hook gets the section defaults */
export const heroInitiativeRange = (rules: Ruleset) =>
    ruleSystemOf(rules).progression.initiativeRange?.(rules) ?? {
        min: SECTION_DEFAULTS.initiative.heroMin,
        max: SECTION_DEFAULTS.initiative.heroMax,
    };

/** A rolled initiative is shown as the signed modifier of the roll, the stored base takes no part in it */
export const shownInitiative = (
    rules: Ruleset | undefined,
    hero: { dexterity: number; initiative: number }
): string | number => {
    const modifier =
        rules &&
        ruleSystemOf(rules).progression.initiativeModifier?.(rules, hero);

    return typeof modifier === 'number' ? signed(modifier) : hero.initiative;
};
