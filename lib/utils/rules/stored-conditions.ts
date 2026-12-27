import type { Ruleset } from '@/lib/utils/rules/schema';

type Custom = NonNullable<Ruleset['conditions']['custom']>;

const NONE: Custom = [];

/** As stored, also for a base that does not offer them. Lookup-free: every client page reaches it */
export const storedCustomConditions = (
    source: Partial<Pick<Ruleset, 'conditions'>> | undefined
): Custom => source?.conditions?.custom ?? NONE;
