import type { Condition } from '@/lib/utils/abilities/schema';

export function conditionReadsSave(c: Condition): boolean {
    switch (c.type) {
        case 'saveResult':
            return true;
        case 'not':
            return conditionReadsSave(c.condition);
        case 'all':
        case 'any':
            return c.conditions.some(conditionReadsSave);
        default:
            return false;
    }
}

export function conditionRequiresDeadTarget(c?: Condition): boolean {
    if (!c) return false;

    if (c.type === 'targetDead') return true;

    if (c.type === 'all') return c.conditions.some(conditionRequiresDeadTarget);

    return c.type === 'any' && c.conditions.every(conditionRequiresDeadTarget);
}

export function conditionRequiresStill(c?: Condition): boolean {
    if (!c) return false;

    if (c.type === 'notMoved') return true;

    return c.type === 'all' && c.conditions.some(conditionRequiresStill);
}

export function hasCreatureTypeCondition(c: Condition | undefined): boolean {
    if (!c) return false;

    if (c.type === 'targetCreatureType') return true;

    if (c.type === 'not') return hasCreatureTypeCondition(c.condition);

    return (
        (c.type === 'all' || c.type === 'any') &&
        c.conditions.some(hasCreatureTypeCondition)
    );
}
