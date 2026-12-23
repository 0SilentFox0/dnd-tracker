import type { Rng } from '@/lib/utils/common/rng';
import { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { CritRules } from '@/lib/utils/rules/systems/types';
import type { CritCatalog, CriticalEffect } from '@/types/battle-crits';

export const NEUTRAL_CRIT: CritRules = {
    ...SECTION_DEFAULTS.criticals,
    effects: false,
};

export const critRulesOf = (rules: Ruleset | undefined): CritRules =>
    (rules && ruleSystemOf(rules).combat.crit?.(rules)) || NEUTRAL_CRIT;

/** Undefined when the system has no critical effects to pick from */
export const critCatalogOf = (
    rules: Ruleset | undefined
): CritCatalog | undefined =>
    rules && ruleSystemOf(rules).combat.critCatalog?.(rules);

/** Spends exactly one rng value even when nothing is left to pick, so replays stay aligned */
export const randomCritEffect = (
    options: readonly CriticalEffect[],
    rng: Rng
): CriticalEffect | undefined =>
    options[Math.min(Math.floor(rng() * options.length), options.length - 1)];
