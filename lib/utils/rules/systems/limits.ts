import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    ruleSystemOf,
    SystemNotInstalledError,
} from '@/lib/utils/rules/systems/lookup';
import type {
    LimitKind,
    Range,
    SystemLimits,
} from '@/lib/utils/rules/systems/types/limits';

export type { LimitKind, Range, SystemLimits };

export const DEFAULT_LIMITS: Required<SystemLimits> = {
    spellRank: { min: 0, max: MAX_SPELL_LEVEL },
    dc: { min: 5, max: 30 },
    unitLevel: { min: 1, max: 30 },
    actionAmount: { max: 9 },
};

/** Rules that have not loaded yet have the default limits */
export type LimitRules = { system?: SystemSelection } | undefined;

/** A browser asks before the install root has run: the default limits then */
const declared = (rules: LimitRules): SystemLimits | undefined => {
    if (!rules?.system) return undefined;

    try {
        return ruleSystemOf({ system: rules.system }).limits;
    } catch (error) {
        if (error instanceof SystemNotInstalledError) return undefined;

        throw error;
    }
};

export const systemLimitsOf = (rules: LimitRules): Required<SystemLimits> => ({
    ...DEFAULT_LIMITS,
    ...declared(rules),
});

/** `place` is the range of a field that had its own one; the system's limit wins over it */
export function limitOf(
    rules: LimitRules,
    kind: LimitKind,
    place?: Range
): Range {
    const range: { min?: number; max: number } =
        declared(rules)?.[kind] ?? place ?? DEFAULT_LIMITS[kind];

    return { min: range.min ?? 1, max: range.max };
}
