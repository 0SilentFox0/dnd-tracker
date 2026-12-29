import type { RulesVersionSource } from '@/lib/constants/rules-history';
import type { PublicUser } from '@/types/campaign/campaigns';
import type { MagicConversion } from '@/types/magic-conversion';
import type { LogLine } from '@/types/text';

export type RuleChange = { section: string; item: string } & (
    | { kind: 'toggle'; before: boolean; after: boolean }
    | { kind: 'number'; before: number; after: number }
    | { kind: 'list'; added: LogLine[]; removed: LogLine[]; edited: LogLine[] }
    | { kind: 'other' }
);

export type RestoreWarning =
    | { code: 'conditionsKept'; names: string[] }
    /** The modules of the old version are no longer a valid set */
    | { code: 'modulesKept' }
    | { code: 'heroesRecalculated'; modules: string[] }
    /** Custom mechanics with an effect of a module the result does not play; kept, inert */
    | { code: 'mechanicsOff'; names: LogLine[] };

export type RestoreBlock =
    | 'unreadable'
    | 'systemLocked'
    | 'modulesInBattle'
    | 'conditionsLimit'
    | 'paymentInBattle';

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
    /** The rollback would not change the stored rules */
    same: boolean;
    /** The heroes' reserves after the rollback; `null` when the payment does not change */
    conversion: MagicConversion | null;
    /** Hash of the rules the DM is shown, sent back with the rollback */
    expected: string;
}
