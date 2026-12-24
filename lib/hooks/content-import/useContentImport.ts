'use client';

import { useState } from 'react';

import { useImportAiMapping } from './useImportAiMapping';
import { useImportRuns } from './useImportRuns';

import { contentExampleUrl } from '@/lib/api/content-import';
import { useTranslator } from '@/lib/i18n/use-translator';
import { downloadText } from '@/lib/utils/common/download-text';
import { errorMessage } from '@/lib/utils/common/error-message';
import {
    autoMap,
    IMPORT_SPECS,
    ImportFileError,
    missingRequired,
    parseTable,
} from '@/lib/utils/content/import';
import { AggregateImportFileError } from '@/lib/utils/content/import/table';
import {
    loadStoredMapping,
    readImportFile,
    reportToCsv,
    statusKey,
} from '@/lib/utils/content/import/wizard';
import type {
    ImportKind,
    ImportMapping,
    ParsedTable,
} from '@/types/content-import';

export type ImportStep = 'file' | 'columns' | 'preview' | 'result';

export function useContentImport(campaignId: string, kind: ImportKind) {
    const t = useTranslator();

    const spec = IMPORT_SPECS[kind];

    const [aggregateFile, setAggregateFile] = useState<File | null>(null);

    const [step, setStep] = useState<ImportStep>('file');

    const [file, setFile] = useState<{
        name: string | null;
        table: ParsedTable | null;
    }>({ name: null, table: null });

    const [mapping, setMapping] = useState<ImportMapping>({});

    const [error, setError] = useState<string | null>(null);

    const runs = useImportRuns({
        campaignId,
        kind,
        table: file.table,
        mapping,
        setError,
        onDone: setStep,
    });

    const ai = useImportAiMapping({
        campaignId,
        kind,
        enabled: step === 'columns',
        table: file.table,
        setMapping,
        setError,
    });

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
            runs.clearReports();
            ai.clearNotes();
            setStep('columns');
        } catch (e) {
            if (e instanceof AggregateImportFileError) {
                setAggregateFile(next);

                return;
            }

            setError(
                e instanceof ImportFileError
                    ? t(e.message, e.params)
                    : errorMessage(e, t('contentImport.errors.readFailed'))
            );
        }
    }

    function reset() {
        setAggregateFile(null);
        setStep('file');
        setFile({ name: null, table: null });
        setMapping({});
        runs.reset();
        setError(null);
        ai.clearNotes();
    }

    function downloadErrors() {
        const report = runs.result ?? runs.preview;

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
        aggregateFile,
        step,
        file,
        mapping: {
            value: mapping,
            set: (header: string, key: string | null) => {
                setMapping((current) => ({ ...current, [header]: key }));
                runs.clearPreview();
            },
            missing: missingRequired(spec.fields, mapping),
        },
        ai: {
            available: ai.available,
            busy: ai.busy,
            notes: ai.notes,
            suggest: ai.suggest,
        },
        mode: { value: runs.mode, set: runs.changeMode },
        preview: runs.preview,
        result: runs.result,
        status: { busy: runs.busy, progress: runs.progress, error },
        actions: {
            selectFile,
            runPreview: runs.runPreview,
            runImport: runs.runImport,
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
