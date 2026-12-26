import type { Ruleset } from '@/lib/utils/rules/schema';

export interface MechanicConflict {
    code: 'extraTurnTwice' | 'effectOff';
    mechanicIds: string[];
    /** Module id for the label `gameTerms.module.<id>.name` */
    module?: string;
}

/** Stub: warnings about the mechanics of a ruleset; saving is never blocked */
export function mechanicConflicts(_rules: Ruleset): MechanicConflict[] {
    return [];
}
