'use client';

import { useState } from 'react';

import { importInvalidateKeys } from './keys';
import { type ImportPart, postChunks } from './post-chunks';
import { useImportCore } from './useImportCore';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { errorMessage } from '@/lib/utils/common/error-message';
import {
    applyMapping,
    chunkRows,
    IMPORT_LIMITS,
    IMPORT_SPECS,
} from '@/lib/utils/content/import';
import {
    mergeReports,
    saveStoredMapping,
} from '@/lib/utils/content/import/wizard';
import type {
    ImportKind,
    ImportMapping,
    ImportMode,
    ImportReport,
    ParsedTable,
} from '@/types/content/import';

interface Params {
    campaignId: string;
    kind: ImportKind;
    table: ParsedTable | null;
    mapping: ImportMapping;
    setError: (error: string | null) => void;
    onDone: (step: 'preview' | 'result') => void;
}

type Progress = { done: number; total: number };

const mappedChunks = (
    source: { table: ParsedTable; mapping: ImportMapping; kind: ImportKind },
    limit: 'rowsPerRequest' | 'writeChunkRows'
) => {
    const { fields } = IMPORT_SPECS[source.kind];

    return chunkRows(
        source.table.rows.map(
            (row) => applyMapping(row, source.mapping, fields).value
        ),
        IMPORT_LIMITS[limit],
        IMPORT_LIMITS.chunkBytes
    );
};

export function useImportRuns({
    campaignId,
    kind,
    table,
    mapping,
    setError,
    onDone,
}: Params) {
    const t = useTranslator();

    const core = useImportCore();

    const [mode, setMode] = useState<ImportMode>('create');

    const [preview, setPreview] = useState<ImportReport | null>(null);

    const [result, setResult] = useState<ImportReport | null>(null);

    const [busy, setBusy] = useState(false);

    const [progress, setProgress] = useState<Progress | null>(null);

    async function dryRun(nextMode: ImportMode) {
        if (!table) return;

        setBusy(true);
        setError(null);

        try {
            saveStoredMapping(kind, table.headers, mapping);

            const parts: ImportPart[] = [];

            await postChunks(
                { campaignId, kind },
                mappedChunks({ table, mapping, kind }, 'rowsPerRequest'),
                { mode: nextMode, dryRun: true },
                parts
            );

            setPreview(mergeReports(parts, true));
            onDone('preview');
        } catch (e) {
            setError(errorMessage(e, t('contentImport.errors.previewFailed')));
        } finally {
            setBusy(false);
        }
    }

    async function runImport() {
        if (!table) return;

        const chunks = mappedChunks({ table, mapping, kind }, 'writeChunkRows');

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
        onDone('result');
        setBusy(false);
        setProgress(null);

        if (merged.counts.created + merged.counts.updated > 0)
            await core.invalidate(importInvalidateKeys(campaignId, kind));
    }

    return {
        mode,
        changeMode: (next: ImportMode) => {
            setMode(next);
            void dryRun(next);
        },
        preview,
        result,
        busy,
        progress,
        runPreview: () => dryRun(mode),
        runImport,
        clearPreview: () => setPreview(null),
        clearReports: () => {
            setPreview(null);
            setResult(null);
        },
        reset: () => {
            setMode('create');
            setPreview(null);
            setResult(null);
            setBusy(false);
            setProgress(null);
        },
    };
}
