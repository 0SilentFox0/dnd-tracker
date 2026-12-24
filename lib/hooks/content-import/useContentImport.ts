'use client';

import { useState } from 'react';

import { importInvalidateKeys } from './keys';
import { type ImportPart, postChunks } from './post-chunks';
import { useImportAiMapping } from './useImportAiMapping';
import { useImportCore } from './useImportCore';

import { contentExampleUrl } from '@/lib/api/content-import';
import { useCompendiumAvailable } from '@/lib/hooks/systems';
import { useTranslator } from '@/lib/i18n/use-translator';
import { downloadText } from '@/lib/utils/common/download-text';
import { errorMessage } from '@/lib/utils/common/error-message';
import {
    applyMapping,
    autoMap,
    chunkRows,
    IMPORT_LIMITS,
    IMPORT_SPECS,
    ImportFileError,
    missingRequired,
    parseTable,
} from '@/lib/utils/content/import';
import { AggregateImportFileError } from '@/lib/utils/content/import/table';
import {
    loadStoredMapping,
    mergeReports,
    readImportFile,
    reportToCsv,
    saveStoredMapping,
    statusKey,
} from '@/lib/utils/content/import/wizard';
import type {
    ImportKind,
    ImportMapping,
    ImportMode,
    ImportRecord,
    ImportReport,
    ParsedTable,
} from '@/types/content-import';

export type ImportStep = 'file' | 'columns' | 'preview' | 'result';

const fileErrorText = (t: ReturnType<typeof useTranslator>, e: unknown) =>
    e instanceof AggregateImportFileError
        ? t('compendium.errors.compendiumUnsupported')
        : e instanceof ImportFileError
          ? t(e.message, e.params)
          : errorMessage(e, t('contentImport.errors.readFailed'));

export function useContentImport(campaignId: string, kind: ImportKind) {
    const t = useTranslator();

    const spec = IMPORT_SPECS[kind];

    const compendium = useCompendiumAvailable(campaignId);

    const [aggregateFile, setAggregateFile] = useState<File | null>(null);

    const core = useImportCore();

    const [step, setStep] = useState<ImportStep>('file');

    const [file, setFile] = useState<{
        name: string | null;
        table: ParsedTable | null;
    }>({ name: null, table: null });

    const [mapping, setMapping] = useState<ImportMapping>({});

    const [mode, setMode] = useState<ImportMode>('create');

    const [preview, setPreview] = useState<ImportReport | null>(null);

    const [result, setResult] = useState<ImportReport | null>(null);

    const [busy, setBusy] = useState(false);

    const [progress, setProgress] = useState<{
        done: number;
        total: number;
    } | null>(null);

    const [error, setError] = useState<string | null>(null);

    const ai = useImportAiMapping({
        campaignId,
        kind,
        enabled: step === 'columns',
        table: file.table,
        setMapping,
        setError,
    });

    const records = (table: ParsedTable): ImportRecord[] =>
        table.rows.map((row) => applyMapping(row, mapping, spec.fields).value);

    async function selectFile(next: File) {
        setError(null);

        try {
            const table = parseTable(await readImportFile(next), next.name, {
                blankHeader: (n) => t('contentImport.columnN', { n }),
            });

            setFile({ name: next.name, table });
            setMapping({
                ...autoMap(table.headers, spec.fields),
                ...loadStoredMapping(kind, table.headers, spec.fields),
            });
            setPreview(null);
            setResult(null);
            ai.clearNotes();
            setStep('columns');
        } catch (e) {
            if (compendium && e instanceof AggregateImportFileError) {
                setAggregateFile(next);

                return;
            }

            setError(fileErrorText(t, e));
        }
    }

    async function dryRun(nextMode: ImportMode) {
        const { table } = file;

        if (!table) return;

        setBusy(true);
        setError(null);

        try {
            saveStoredMapping(kind, table.headers, mapping);

            const parts: ImportPart[] = [];

            await postChunks(
                { campaignId, kind },
                chunkRows(
                    records(table),
                    IMPORT_LIMITS.rowsPerRequest,
                    IMPORT_LIMITS.chunkBytes
                ),
                { mode: nextMode, dryRun: true },
                parts
            );

            setPreview(mergeReports(parts, true));
            setStep('preview');
        } catch (e) {
            setError(errorMessage(e, t('contentImport.errors.previewFailed')));
        } finally {
            setBusy(false);
        }
    }

    async function runImport() {
        const { table } = file;

        if (!table) return;

        const chunks = chunkRows(
            records(table),
            IMPORT_LIMITS.writeChunkRows,
            IMPORT_LIMITS.chunkBytes
        );

        const parts: ImportPart[] = [];

        setBusy(true);
        setError(null);
        setProgress({ done: 0, total: chunks.length });

        try {
            await postChunks(
                { campaignId, kind },
                chunks,
                { mode, dryRun: false },
                parts,
                (done) => setProgress({ done, total: chunks.length })
            );
        } catch (e) {
            setError(
                t('contentImport.errors.importInterrupted', {
                    reason: errorMessage(
                        e,
                        t('contentImport.errors.importFailed')
                    ),
                    done: parts.length,
                    total: chunks.length,
                })
            );
        }

        const merged = mergeReports(parts, false);

        setResult(merged);
        setStep('result');
        setBusy(false);
        setProgress(null);

        if (merged.counts.created + merged.counts.updated > 0)
            await core.invalidate(importInvalidateKeys(campaignId, kind));
    }

    function reset() {
        setAggregateFile(null);
        setStep('file');
        setFile({ name: null, table: null });
        setMapping({});
        setMode('create');
        setPreview(null);
        setResult(null);
        setBusy(false);
        setProgress(null);
        setError(null);
        ai.clearNotes();
    }

    function downloadErrors() {
        const report = result ?? preview;

        if (file.table && report)
            downloadText(
                `${kind}-errors.csv`,
                reportToCsv(file.table, report, {
                    statusHeader: t('contentImport.errorReport.status'),
                    errorsHeader: t('contentImport.errorReport.errors'),
                    status: (s, dry) => t(statusKey(s, dry)),
                }),
                'text/csv'
            );
    }

    return {
        spec,
        compendium,
        aggregateFile,
        step,
        file,
        mapping: {
            value: mapping,
            set: (header: string, key: string | null) => {
                setMapping((current) => ({ ...current, [header]: key }));
                setPreview(null);
            },
            missing: missingRequired(spec.fields, mapping),
        },
        ai: {
            available: ai.available,
            busy: ai.busy,
            notes: ai.notes,
            suggest: ai.suggest,
        },
        mode: {
            value: mode,
            set: (next: ImportMode) => {
                setMode(next);
                void dryRun(next);
            },
        },
        preview,
        result,
        status: { busy, progress, error },
        actions: {
            selectFile,
            runPreview: () => dryRun(mode),
            runImport,
            back: () => {
                setError(null);
                setStep((s) => (s === 'preview' ? 'columns' : 'file'));
            },
            reset,
            downloadErrors,
        },
        urls: { example: contentExampleUrl(campaignId, kind) },
    };
}

export type ContentImportState = ReturnType<typeof useContentImport>;
