'use client';
import { type Dispatch, useCallback } from 'react';

import type { CompendiumImportAction } from './compendium-import-state';

import { readCompendiumFile } from '@/lib/utils/compendium-import/file';
import { categoryInventory } from '@/lib/utils/compendium-import/flow';

interface FileSelectDeps {
    dispatch: Dispatch<CompendiumImportAction>;
    invalidate(): void;
    startRequest(): AbortController;
    setCategories(kinds: string[]): void;
    setExcludedChapters(ids: string[]): void;
}

export function useCompendiumFileSelect({
    dispatch,
    invalidate,
    startRequest,
    setCategories,
    setExcludedChapters,
}: FileSelectDeps) {
    return useCallback(
        async (picked: File) => {
            const abort = startRequest();

            dispatch({
                type: 'fileStarted',
                file: { name: picked.name, size: picked.size },
            });
            invalidate();
            setExcludedChapters([]);
            try {
                const parsed = await readCompendiumFile(picked, abort.signal);

                if (abort.signal.aborted) return;

                dispatch({ type: 'fileRead', root: parsed });
                setCategories(
                    categoryInventory(parsed)
                        .filter((row) => row.selected)
                        .map((row) => row.kind)
                );
            } catch (e) {
                if (!abort.signal.aborted)
                    dispatch({
                        type: 'readFailed',
                        failure: { error: e, key: 'errors.readFailed' },
                    });
            } finally {
                if (!abort.signal.aborted) dispatch({ type: 'readEnded' });
            }
        },
        [dispatch, invalidate, setCategories, setExcludedChapters, startRequest]
    );
}
