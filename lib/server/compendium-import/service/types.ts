import { z } from 'zod';

import {
    type AdaptedEntry,
    type CompendiumServer,
    TARGET_KINDS,
} from '../types';

import type {
    PlanContext,
    PlannedWrite,
    SavedWrite,
} from '@/lib/server/compendium-import/plan/plan';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    COMPENDIUM_LIMITS,
    CompendiumError,
    type JsonRecord,
} from '@/lib/utils/compendium-import/parse';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';
import type {
    CompendiumReport,
    ImportInput,
} from '@/types/content/compendium-import';
export type {
    CompendiumReport,
    DependencyChoice,
    ImportInput,
} from '@/types/content/compendium-import';

const CLASSES_SECTION = 'classes';

export const CLASSES_RULE_PATH = `rules.${CLASSES_SECTION}`;

const targetKind = z.enum(TARGET_KINDS);

const safeKey = z
    .string()
    .max(2000)
    .refine((s) => !['__proto__', 'constructor', 'prototype'].includes(s));

const boundedRecord = <T extends z.ZodType>(schema: T) =>
    z.record(safeKey, schema).refine((v) => Object.keys(v).length <= 2000);

export const ImportInputSchema = z.strictObject({
    json: z.string().max(COMPENDIUM_LIMITS.bytes),
    categories: z.array(z.string().min(1).max(100)).max(100).optional(),
    sourceBindings: boundedRecord(z.string().min(1).max(128)).optional(),
    bindings: boundedRecord(
        z.strictObject({ kind: targetKind, id: z.string().min(1).max(100) })
    ).optional(),
    overwriteKeys: z.array(safeKey).max(2000).optional(),
    excludedKeys: z.array(safeKey).max(2000).optional(),
    excludedPaths: z
        .array(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*\[\d+\]$/))
        .max(2000)
        .optional(),
    dependencies: z
        .array(
            z.strictObject({
                refKey: safeKey,
                templateId: z.string().min(1).max(100),
                kind: targetKind,
                localId: z.string().min(1).max(100),
                edition: z.enum(['classic', 'one', 'unknown']),
            })
        )
        .max(2000)
        .optional(),
    allowMixedEdition: z.boolean().optional(),
    rulesPatch: RulesetPatchSchema.optional(),
});

export function validatedInput(input: ImportInput): ImportInput {
    const parsed = ImportInputSchema.safeParse(input);

    if (!parsed.success) throw new CompendiumError('INVALID_INPUT');

    return parsed.data;
}

export interface RepositoryContext extends PlanContext {
    extraEntries?: AdaptedEntry[];
    hasCharacters?: boolean;
    classesEnabled?: boolean;
    hasClasses?: boolean;
    customConditionKeys?: string[];
    /** Content kinds of the campaign composition; absent means all of them */
    activeKinds?: ReadonlySet<string>;
}
export interface ImportRepository {
    authorize(actor: Actor): Promise<void>;
    /** The adapters of the campaign's rule system; throws COMPENDIUM_UNSUPPORTED when it has none */
    compendium(actor: Actor): Promise<CompendiumServer>;
    loadContext(
        actor: Actor,
        input: ImportInput,
        entries?: AdaptedEntry[]
    ): Promise<RepositoryContext>;
    findRun(
        actor: Actor,
        key: string
    ): Promise<{ requestHash: string; report: CompendiumReport } | undefined>;
    transaction<T>(
        actor: Actor,
        callback: (repository: ImportRepository) => Promise<T>
    ): Promise<T>;
    write(actor: Actor, row: PlannedWrite): Promise<string>;
    saveEntry(actor: Actor, row: SavedWrite): Promise<void>;
    saveSources(actor: Actor, sources: JsonRecord[]): Promise<void>;
    saveRun(
        actor: Actor,
        key: string,
        requestHash: string,
        report: CompendiumReport
    ): Promise<void>;
    applyRules?(actor: Actor, patch: JsonRecord): Promise<void>;
}
