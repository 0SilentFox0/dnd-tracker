'use client';
import { useCallback, useEffect, useReducer } from 'react';

import {
    compendiumImportReducer,
    initialCompendiumImportState,
    withExcludedKey,
} from './compendium-import-state';
import { type CompendiumPhase, compendiumPhaseOf } from './compendium-phase';
import { compendiumRunOpener } from './compendiumRunOpener';
import { compendiumKeys } from './keys';
import { useCompendiumFileSelect } from './useCompendiumFileSelect';
import { useCompendiumMedia } from './useCompendiumMedia';
import { useCompendiumRequests } from './useCompendiumRequests';
import { useCompendiumSelection } from './useCompendiumSelection';

import { useImportCore } from '@/lib/hooks/content-import';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    compendiumErrorMessage,
    excludeAllBlocked,
    projectInput,
} from '@/lib/utils/compendium-import/flow';
import { reportMediaProgress } from '@/lib/utils/compendium-import/media-loop';
import type { CompendiumOptions } from '@/types/compendium-import';

export type { CompendiumPhase };

export function useCompendiumImport(campaignId: string, initialFile?: File) {
    const core = useImportCore();

    const { startRequest } = core;

    const t = useTranslator('compendium');

    const [state, dispatch] = useReducer(
        compendiumImportReducer,
        initialCompendiumImportState
    );

    const { root, options, preview, input, rights, reading, failure } = state;

    const media = useCompendiumMedia(campaignId);

    const requests = useCompendiumRequests(campaignId, !!preview);

    const busy =
        reading ||
        requests.preview.isPending ||
        requests.confirm.isPending ||
        requests.openRun.isPending;

    const invalidate = useCallback(() => {
        dispatch({ type: 'invalidate' });
    }, []);

    const {
        categories,
        excludedChapters,
        setCategories,
        setExcludedChapters,
        toggleCategory,
        selectCategories,
        toggleChapter,
        setChapterExclusions,
    } = useCompendiumSelection(invalidate);

    const fail = (error: unknown, failureKey: string) =>
        dispatch({ type: 'failure', failure: { error, key: failureKey } });

    const changeOptions = (value: CompendiumOptions) => {
        dispatch({ type: 'options', options: value, invalidate: true });
    };

    const selectFile = useCompendiumFileSelect({
        dispatch,
        invalidate,
        startRequest,
        setCategories,
        setExcludedChapters,
    });

    useEffect(() => {
        if (initialFile) void selectFile(initialFile);
    }, [initialFile, selectFile]);

    async function runPreview(nextOptions = options) {
        if (!root) return;

        dispatch({ type: 'previewStarted' });

        const abort = startRequest();

        try {
            const next = projectInput(
                root,
                categories,
                nextOptions,
                excludedChapters
            );

            const data = await requests.preview.mutateAsync({
                next,
                signal: abort.signal,
            });

            if (abort.signal.aborted) return;

            dispatch({
                type: 'previewed',
                preview: data,
                input: next,
                idempotencyKey: crypto.randomUUID(),
            });
        } catch (e) {
            if (!abort.signal.aborted) fail(e, 'errors.previewFailed');
        }
    }

    async function confirm() {
        if (!preview || !input || !rights || busy) return;

        dispatch({ type: 'failure', failure: null });

        const abort = startRequest();

        try {
            const report = await requests.confirm.mutateAsync({
                body: {
                    input,
                    token: preview.token,
                    idempotencyKey: state.idempotencyKey,
                    rightsConfirmed: rights,
                },
                signal: abort.signal,
            });

            if (abort.signal.aborted) return;

            dispatch({ type: 'confirmed', result: report });

            const queued = reportMediaProgress(report);

            if (queued && queued.pending > 0) media.start(queued);

            void core.invalidate([compendiumKeys.all(campaignId)]);
        } catch (e) {
            if (!abort.signal.aborted) fail(e, 'errors.confirmFailed');
        }
    }

    function applyExclusion(next: CompendiumOptions) {
        dispatch({ type: 'options', options: next });
        void runPreview(next);
    }

    const excludeBlockedRows = () => {
        if (preview)
            applyExclusion(
                excludeAllBlocked(
                    options,
                    preview.graph,
                    preview.report.nextActions
                )
            );
    };

    const excludeRow = (rowKey: string) =>
        applyExclusion(withExcludedKey(options, rowKey));

    const openRun = compendiumRunOpener({
        media,
        invalidate,
        reset: () => dispatch({ type: 'sourceCleared' }),
        setResult: (report) => dispatch({ type: 'result', result: report }),
        setFailure: (next) => dispatch({ type: 'failure', failure: next }),
        load: requests.openRun.mutateAsync,
    });

    const close = () => {
        core.abort();
        media.stop();
        dispatch({ type: 'closed' });
        setCategories([]);
    };

    const phase = compendiumPhaseOf({
        reading,
        previewing: requests.preview.isPending,
        confirming: requests.confirm.isPending,
        media: media.running,
        opening: requests.openRun.isPending,
    });

    return {
        state: {
            root,
            file: state.file,
            categories,
            excludedChapters,
            options,
            preview,
            input,
            result: state.result,
            rights,
            targets: requests.targetList,
            busy,
            phase,
            media: media.progress,
            mediaPaused: media.paused,
            error: failure
                ? compendiumErrorMessage(t, failure.error, failure.key)
                : requests.targets.isError && preview
                  ? t('errors.optionsLoadFailed')
                  : '',
        },
        actions: {
            selectFile,
            changeOptions,
            applyOptions: applyExclusion,
            setOptions: (value: CompendiumOptions) =>
                dispatch({ type: 'options', options: value }),
            toggleCategory,
            selectCategories,
            toggleChapter,
            setChapterExclusions,
            setRights: (value: boolean) =>
                dispatch({ type: 'rights', rights: value }),
            runPreview,
            confirm,
            excludeBlockedRows,
            excludeRow,
            openRun,
            close,
            media: {
                resume: media.resume,
                retryFailed: media.retryFailed,
                stop: media.stop,
            },
        },
    };
}

export type CompendiumImportController = ReturnType<typeof useCompendiumImport>;
