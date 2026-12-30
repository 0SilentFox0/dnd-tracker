import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells/spells';
import { ContentError } from '@/lib/utils/api/content-error';
import {
    type LimitKind,
    limitOf,
    type LimitRules,
    type Range,
} from '@/lib/utils/rules/systems/limits';

// Apart from `limits`: the refusal is a server text, and `limits` reaches the client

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
