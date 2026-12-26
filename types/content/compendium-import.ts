import type { ErrorParams } from '@/lib/constants/api-errors';
import type { ContentKind } from '@/lib/constants/content/kinds';
import type { Locale } from '@/lib/i18n/config';
import type { JsonRecord } from '@/lib/utils/compendium-import/parse';

export type TargetKind = ContentKind | 'scenarioPages';

export interface ImportIssue {
    code: string;
    severity: 'warning' | 'error';
    path: string;
    params?: ErrorParams;
    action?: string;
}

export type MediaReason =
    | 'MEDIA_INVALID_URL'
    | 'MEDIA_HTTPS_ONLY'
    | 'MEDIA_INTERNAL_PATH'
    | 'MEDIA_LIMIT'
    | 'MEDIA_EXTRA'
    | 'MEDIA_NESTED'
    | 'MEDIA_PRIVATE_HOST'
    | 'MEDIA_DNS'
    | 'MEDIA_TIMEOUT'
    | 'MEDIA_TOO_LARGE'
    | 'MEDIA_REDIRECTS'
    | 'MEDIA_HTTP_STATUS'
    | 'MEDIA_BAD_FORMAT'
    | 'MEDIA_FETCH_FAILED'
    | 'MEDIA_STORAGE_FAILED'
    | 'MEDIA_TARGET_CUSTOMIZED'
    | 'MEDIA_TARGET_GONE';

export interface MediaTarget {
    kind: TargetKind;
    localId: string;
    field?: 'avatar' | 'icon';
    mediaId?: string;
    status?: 'saved' | 'skipped';
    reason?: MediaReason;
}

export interface MediaItem {
    id: string;
    url: string;
    targets: MediaTarget[];
    status: 'pending' | 'saved' | 'failed';
    reason?: MediaReason;
    params?: { status?: number };
    retryable?: boolean;
    storedUrl?: string;
    leaseUntil?: number;
    attempts: number;
}

export interface MediaPlanSummary {
    queued: number;
    skipped: Partial<Record<MediaReason, number>>;
}

export type MediaReportState = MediaPlanSummary & { items?: MediaItem[] };

export interface MediaProgress {
    runId: string;
    total: number;
    saved: number;
    failed: number;
    skipped: number;
    pending: number;
    retryable: number;
    failures: Array<{
        id: string;
        host: string;
        file: string;
        reason: MediaReason;
        params?: { status?: number };
    }>;
}

export interface AdaptOptions {
    locale?: Locale;
    excludedPaths?: readonly string[];
    categories?: readonly string[];
    sourceBindings?: Readonly<Record<string, string>>;
}

export interface DependencyChoice {
    refKey: string;
    templateId: string;
    kind: TargetKind;
    localId: string;
    edition: 'classic' | 'one' | 'unknown';
}

export interface ImportInput extends AdaptOptions {
    json: string;
    bindings?: Record<string, { kind: TargetKind; id: string }>;
    overwriteKeys?: string[];
    excludedKeys?: string[];
    dependencies?: DependencyChoice[];
    allowMixedEdition?: boolean;
    rulesPatch?: JsonRecord;
}

export interface CompendiumReport {
    adapterVersion: string;
    runId?: string;
    counts: {
        created: number;
        updated: number;
        unchanged: number;
        errors: number;
    };
    rows: Array<{
        canonicalKey: string;
        kind: TargetKind;
        targetId: string;
        status: string;
        coverage: 'native' | 'partial' | 'manual';
        issues: ImportIssue[];
    }>;
    nextActions: ImportIssue[];
    recommendedRulesPatch?: JsonRecord;
    readyToImport: boolean;
    readyToPlay: boolean;
    sources: JsonRecord[];
    editionSummary: Record<string, number>;
    countsByCategory: Record<
        string,
        { present: number; mapped: number; partial: number; skipped: number }
    >;
    issueCounts: Record<string, number>;
    omittedIssues: number;
    media?: MediaReportState;
}

export type CompendiumOptions = Omit<ImportInput, 'json' | 'categories'>;

export type CompendiumGraphRow = {
    key: string;
    name: string;
    kind: TargetKind;
    inputPath?: string;
    refs: Array<{
        key: string;
        kind: string;
        name: string;
        source: string;
        edition: string;
        unresolved?: boolean;
    }>;
    summary?: unknown;
};

export type CompendiumPreview = {
    token: string;
    report: CompendiumReport;
    graph: CompendiumGraphRow[];
    rulesDiff?: unknown;
};

export type CompendiumTarget = { kind: TargetKind; id: string; name: string };

export type CompendiumTargets = {
    local: CompendiumTarget[];
    templates: Array<{
        id: string;
        name: string;
        edition: 'one';
        rows: CompendiumTarget[];
    }>;
};

export type CompendiumRun = { id: string; report?: CompendiumReport };

export type CompendiumRunsPage = { runs: CompendiumRun[]; hasMore: boolean };

export type CompendiumSourceEntry = {
    canonicalKey: string;
    originalName: string;
    sourceJson: string;
    edition: string;
    attribution: unknown;
    notes: string;
    issues: unknown;
};

export type CompendiumEntriesPage = {
    entries: CompendiumSourceEntry[];
    hasMore: boolean;
};

export type CompendiumConfirmBody = {
    input: ImportInput;
    token: string;
    idempotencyKey: string;
    rightsConfirmed: boolean;
};
