import type { Condition } from '@/lib/utils/abilities/schema';

function stateOnly(c: Condition): boolean {
    if (c.type === 'notMoved' || c.type === 'inLight') return true;

    if (c.type === 'not') return stateOnly(c.condition);

    return (
        (c.type === 'all' || c.type === 'any') && c.conditions.every(stateOnly)
    );
}

/** The part of a condition decidable at use time without an event: a wholly state-based condition, or the state-based members of an `all`. */
export function conditionKnownAtUse(c?: Condition): Condition | undefined {
    if (!c) return undefined;

    if (stateOnly(c)) return c;

    if (c.type !== 'all') return undefined;

    const parts = c.conditions.flatMap((x) => {
        const p = conditionKnownAtUse(x);

        return p ? [p] : [];
    });

    return parts.length ? { ...c, conditions: parts } : undefined;
}
