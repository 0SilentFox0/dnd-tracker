import type { MediaRef } from './media/types';

import type { ErrorParams } from '@/lib/constants/api-errors';
import type { Locale } from '@/lib/i18n/config';
import type { Translator } from '@/lib/i18n/translator';
import type { ContentKind } from '@/lib/server/content/define-resource';
import type { CONDITION_KEYS } from '@/lib/utils/abilities/schema/kinds';
import type { Compendium, JsonRecord } from '@/lib/utils/compendium-import/parse';

export type Edition = 'classic' | 'one' | 'unknown';
export type TargetKind = ContentKind | 'scenarioPages';
export const TARGET_KINDS = [
    'units',
    'spells',
    'spell-groups',
    'artifacts',
    'races',
    'classes',
    'feats',
    'backgrounds',
    'scenarioPages',
] as const satisfies readonly TargetKind[];
export interface ImportIssue {
    code: string;
    severity: 'warning' | 'error';
    path: string;
    params?: ErrorParams;
    action?: string;
}
export interface CompendiumRef {
    path: (string | number)[];
    kind: string;
    name: string;
    source: string;
    edition: Edition;
    parent?: string[];
    /** The row it points at has to be of this type, else the named issue */
    expects?: { type: string; error: string };
}
export interface AdaptedEntry {
    inputPath?: string;
    key: string;
    inputKind: string;
    kind: TargetKind;
    source: string;
    edition: Edition;
    name: string;
    body: JsonRecord;
    refs: CompendiumRef[];
    notes: string;
    issues: ImportIssue[];
    mergeParent?: CompendiumRef;
    attribution?: JsonRecord;
    media?: MediaRef[];
    /** The last part of the key's parent is a place in the file, see `keepStoredKeys` */
    positional?: true;
}
export interface AdaptedCompendium {
    entries: AdaptedEntry[];
    issues: ImportIssue[];
    sources: JsonRecord[];
    blocked?: Array<{ key?: string; path: string }>;
    embedded?: Record<string, number>;
}
export interface AdaptOptions {
    locale?: Locale;
    excludedPaths?: readonly string[];
    categories?: readonly string[];
    sourceBindings?: Readonly<Record<string, string>>;
}
export type ConditionMarker = (typeof CONDITION_KEYS)[number];
export interface CustomConditionRule {
    key: string;
    name: string;
    description: string;
    markers: ConditionMarker[];
}
export interface AssembledRow {
    kind: TargetKind;
    /** With its nested entries already in */
    body: JsonRecord;
    /** What the source gives for each nested entry of the row, this file and earlier ones; no edits of the DM */
    parts: JsonRecord[];
    stored?: JsonRecord;
}
/** What a rule system gives the pipeline: the file format, read into the content of its campaigns */
export interface CompendiumServer {
    /** Part of the preview fingerprint and of every stored entry: a new value asks for a new preview */
    version: string;
    adapt(root: Compendium, options: AdaptOptions): AdaptedCompendium;
    /** Conditions of the file as campaign rules, known ones included */
    customConditions(root: Compendium): CustomConditionRule[];
    /** Fields of a row that follow from its nested entries, or the code of the issue when they do not */
    complete?(row: AssembledRow): { fields?: JsonRecord; error?: string };
}
export type Adapter = (
    row: JsonRecord,
    context: AdapterContext
) => {
    kind: TargetKind;
    body: JsonRecord;
    refs?: CompendiumRef[];
    notes?: string;
    media?: MediaRef[];
} | null;
export interface AdapterContext {
    root: Compendium;
    inputKind: string;
    path: string;
    source: string;
    edition: Edition;
    key: string;
    issues: ImportIssue[];
    t: Translator;
}

export function issue(
    code: string,
    path: string,
    severity: ImportIssue['severity'] = 'warning',
    params?: ErrorParams
): ImportIssue {
    return { code, path, severity, ...(params && { params }) };
}

export function translateCompendiumIssue(
    t: Translator,
    entry: ImportIssue
): ImportIssue {
    if (typeof entry.action === 'string') return entry;

    const { params, ...rest } = entry;

    const key = `issues.${entry.code}`;

    return {
        ...rest,
        action: t.has(key) ? t(key, params) : t('issues.default'),
    };
}

export function translateCompendiumReport<
    R extends {
        rows: Array<{ issues: ImportIssue[] }>;
        nextActions: ImportIssue[];
    },
>(t: Translator, report: R): R {
    const translate = (issues: ImportIssue[]) =>
        issues.map((entry) => translateCompendiumIssue(t, entry));

    return {
        ...report,
        rows: report.rows.map((row) => ({
            ...row,
            issues: translate(row.issues),
        })),
        nextActions: translate(report.nextActions),
    };
}
