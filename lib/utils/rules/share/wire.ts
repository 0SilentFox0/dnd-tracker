import type { BuiltPack } from './export';
import type { ImportPlan } from './plan';

export type PackExport = BuiltPack;

export type PackImportPreview = {
    plan: Omit<ImportPlan, 'patch' | 'slots'>;
    /** What the rules were when the plan was made */
    basis: string;
    /** Entry key -> the rule in words */
    texts: Record<string, string[]>;
};

export type PackImportAdded = {
    added: { mechanics: number; scales: number; conditions: number };
};

export type PackImportResult = PackImportPreview | PackImportAdded;
