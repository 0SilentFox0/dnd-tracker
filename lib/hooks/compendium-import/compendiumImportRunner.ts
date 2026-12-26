import type { Dispatch } from 'react';

import {
    type CompendiumImportAction,
    type CompendiumImportState,
    withExcludedKey,
} from './compendium-import-state';
import { compendiumWriteKeys } from './keys';
import type { useCompendiumMedia } from './useCompendiumMedia';
import type { useCompendiumRequests } from './useCompendiumRequests';

import type { useImportCore } from '@/lib/hooks/content-import';
import {
    excludeAllBlocked,
    projectInput,
} from '@/lib/utils/compendium-import/flow';
import { reportMediaProgress } from '@/lib/utils/compendium-import/media-loop';
import { reportKinds } from '@/lib/utils/compendium-import/report-kinds';
import type { CompendiumOptions } from '@/types/content/compendium-import';

interface RunnerContext {
    campaignId: string;
    state: CompendiumImportState;
    selection: { categories: string[]; excludedChapters: string[] };
    busy: boolean;
    dispatch: Dispatch<CompendiumImportAction>;
    core: Pick<ReturnType<typeof useImportCore>, 'startRequest' | 'invalidate'>;
    requests: Pick<
        ReturnType<typeof useCompendiumRequests>,
        'preview' | 'confirm'
    >;
    media: Pick<ReturnType<typeof useCompendiumMedia>, 'start'>;
}

export function compendiumImportRunner({
    campaignId,
    state,
    selection,
    busy,
    dispatch,
    core,
    requests,
    media,
}: RunnerContext) {
    const { root, options, preview, input, rights } = state;

    const fail = (error: unknown, failureKey: string) =>
        dispatch({ type: 'failure', failure: { error, key: failureKey } });

    async function runPreview(nextOptions = options) {
        if (!root) return;

        dispatch({ type: 'previewStarted' });

        const abort = core.startRequest();

        try {
            const next = projectInput(
                root,
                selection.categories,
                nextOptions,
                selection.excludedChapters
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

        const abort = core.startRequest();

        try {
            const report = await requests.confirm.mutateAsync({
                body: {
                    input,
                    token: preview.token,
                    idempotencyKey: state.idempotencyKey,
                    rightsConfirmed: rights,
                },
            });

            // Before the check below: the rows are written even if the DM has left the page
            void core.invalidate(
                compendiumWriteKeys(
                    campaignId,
                    reportKinds(report, 'written'),
                    !!input.rulesPatch
                )
            );

            if (abort.signal.aborted) return;

            dispatch({ type: 'confirmed', result: report });

            const queued = reportMediaProgress(report);

            if (queued && queued.pending > 0)
                media.start(queued, reportKinds(report));
        } catch (e) {
            if (!abort.signal.aborted) fail(e, 'errors.confirmFailed');
        }
    }

    function applyOptions(next: CompendiumOptions) {
        dispatch({ type: 'options', options: next });
        void runPreview(next);
    }

    return {
        runPreview,
        confirm,
        applyOptions,
        excludeBlockedRows: () => {
            if (preview)
                applyOptions(
                    excludeAllBlocked(
                        options,
                        preview.graph,
                        preview.report.nextActions
                    )
                );
        },
        excludeRow: (rowKey: string) =>
            applyOptions(withExcludedKey(options, rowKey)),
    };
}
