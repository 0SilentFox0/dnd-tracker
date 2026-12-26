import type { RulesVersionSource } from '@/lib/constants/rules-history';
import type { PublicUser } from '@/types/campaign/campaigns';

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

export interface RulesVersionSummary {
    number: number;
    createdAt: string;
    updatedAt: string;
    source: RulesVersionSource;
    author: PublicUser | null;
    restoredFrom: number | null;
    changed: string[];
    isCurrent: boolean;
}

export interface RulesVersionPreview {
    number: number;
    /** Against the previous version; `null` when that one is already removed */
    made: RuleChange[] | null;
    restore: Omit<RestorePlan, 'next'>;
    /** Hash of the rules the DM is shown, sent back with the rollback */
    expected: string;
}
