export type RuleChange = { section: string; item: string } & (
    | { kind: 'toggle'; before: boolean; after: boolean }
    | { kind: 'number'; before: number; after: number }
    | { kind: 'list'; added: string[]; removed: string[]; edited: string[] }
    | { kind: 'other' }
);

export type RestoreWarning =
    | { code: 'conditionsKept'; names: string[] }
    /** The modules of the old version are no longer a valid set */
    | { code: 'modulesKept' }
    | { code: 'heroesRecalculated'; modules: string[] };

export type RestoreBlock =
    | 'unreadable'
    | 'systemLocked'
    | 'modulesInBattle'
    | 'conditionsLimit';

export interface RestorePlan {
    /** `null` only for `unreadable` */
    next: Record<string, unknown> | null;
    changes: RuleChange[];
    warnings: RestoreWarning[];
    blocked: RestoreBlock | null;
}
