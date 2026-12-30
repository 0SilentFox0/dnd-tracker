import type { Ruleset } from '@/lib/utils/rules/schema';

type Custom = NonNullable<Ruleset['conditions']['custom']>;

const NONE: Custom = [];

/** As stored, also for a base that does not offer them. Lookup-free: every client page reaches it */
export const storedCustomConditions = (
    source: Partial<Pick<Ruleset, 'conditions'>> | undefined
): Custom => source?.conditions?.custom ?? NONE;

/** `section` with the DM's own conditions of `source` */
export const withStoredConditions = (
    section: Ruleset['conditions'],
    source: Pick<Ruleset, 'conditions'>
): Ruleset['conditions'] => ({
    ...section,
    custom: source.conditions.custom,
});
