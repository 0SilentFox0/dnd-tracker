import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import { ContentError } from '@/lib/utils/api/content-error';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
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

const declared = (rules: LimitRules): SystemLimits | undefined =>
    rules?.system
        ? ruleSystemOf({ system: rules.system }).limits
        : undefined;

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

export function assertWithinSystemLimits(
    rules: LimitRules,
    kind: LimitKind,
    value: number,
    place?: Range
): void {
    const { min, max } = limitOf(rules, kind, place);

    if (value < min || value > max)
        throw new ContentError(API_ERRORS.LIMIT_EXCEEDED, 422, undefined, {
            kind: `errors.limitKinds.${kind}`,
            min,
            max,
        });
}

/** The ranks a cast asks for; the spell's own stored rank always passes */
export function assertCastRank(
    rules: LimitRules,
    { castLevel, slotKey }: { castLevel?: number; slotKey?: string },
    spellLevel: number
): void {
    const picked = Number(slotKey?.split(':').pop());

    for (const rank of [
        castLevel,
        // the request schema admits a slot above 9 for the systems that have it
        picked > MAX_SPELL_LEVEL ? picked : undefined,
    ])
        if (rank !== undefined && rank !== spellLevel)
            assertWithinSystemLimits(rules, 'spellRank', rank);
}
