'use client';
import { useCallback, useEffect, useReducer } from 'react';

import {
    compendiumImportReducer,
    initialCompendiumImportState,
} from './compendium-import-state';
import { type CompendiumPhase, compendiumPhaseOf } from './compendium-phase';
import { compendiumImportRunner } from './compendiumImportRunner';
import { compendiumRunOpener } from './compendiumRunOpener';
import { useCompendiumFileSelect } from './useCompendiumFileSelect';
import { useCompendiumMedia } from './useCompendiumMedia';
import { useCompendiumRequests } from './useCompendiumRequests';
import { useCompendiumSelection } from './useCompendiumSelection';

import { useImportCore } from '@/lib/hooks/content-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { compendiumErrorMessage } from '@/lib/utils/compendium-import/flow';
import type { CompendiumOptions } from '@/types/content/compendium-import';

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

    const runner = compendiumImportRunner({
        campaignId,
        state,
        selection: { categories, excludedChapters },
        busy,
        dispatch,
        core,
        requests,
        media,
    });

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
            setOptions: (value: CompendiumOptions) =>
                dispatch({ type: 'options', options: value }),
            toggleCategory,
            selectCategories,
            toggleChapter,
            setChapterExclusions,
            setRights: (value: boolean) =>
                dispatch({ type: 'rights', rights: value }),
            ...runner,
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
