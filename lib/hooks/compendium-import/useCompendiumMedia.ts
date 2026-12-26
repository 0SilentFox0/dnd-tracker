'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { compendiumWriteKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import { processCompendiumMedia } from '@/lib/api/compendium';
import { runMediaLoop } from '@/lib/utils/compendium-import/media-loop';
import type { MediaProgress, TargetKind } from '@/types/content/compendium-import';

const isRetryable = (error: unknown) =>
    !(error instanceof ApiError) ||
    error.status === 409 ||
    error.status === 429 ||
    error.status >= 500;

export function useCompendiumMedia(campaignId: string) {
    const queryClient = useQueryClient();

    const [progress, setProgress] = useState<MediaProgress | null>(null),
        [running, setRunning] = useState(false),
        [paused, setPaused] = useState(false);

    const abort = useRef<AbortController | null>(null),
        current = useRef<MediaProgress | null>(null),
        kinds = useRef<readonly TargetKind[]>([]);

    const stop = useCallback(() => {
        abort.current?.abort();
        abort.current = null;
        setRunning(false);
    }, []);

    useEffect(() => stop, [stop]);

    const update = useCallback((next: MediaProgress) => {
        current.current = next;
        setProgress(next);
    }, []);

    const run = useCallback(
        async (initial: MediaProgress, retryFailed: boolean) => {
            abort.current?.abort();

            const controller = new AbortController();

            const written = kinds.current;

            abort.current = controller;
            update(initial);
            setPaused(false);
            setRunning(true);

            const end = await runMediaLoop(
                (retry) =>
                    processCompendiumMedia(
                        campaignId,
                        { runId: initial.runId, retryFailed: retry },
                        controller.signal
                    ),
                {
                    initial,
                    retryFailed,
                    signal: controller.signal,
                    onProgress: update,
                    isRetryable,
                }
            );

            // An aborted run has stored images too
            for (const queryKey of compendiumWriteKeys(
                campaignId,
                written
            ))
                void queryClient.invalidateQueries({ queryKey });

            if (end === 'aborted') return;

            abort.current = null;
            setRunning(false);
            setPaused(end === 'paused');
        },
        [campaignId, queryClient, update]
    );

    const start = useCallback(
        (initial: MediaProgress, written: readonly TargetKind[]) => {
            kinds.current = written;
            void run(initial, false);
        },
        [run]
    );

    const load = useCallback(
        (initial: MediaProgress, written: readonly TargetKind[]) => {
            stop();
            kinds.current = written;
            update(initial);
            setPaused(initial.pending > 0);
        },
        [stop, update]
    );

    const resume = useCallback(() => {
        if (current.current) void run(current.current, false);
    }, [run]);

    const retryFailed = useCallback(() => {
        if (current.current) void run(current.current, true);
    }, [run]);

    return {
        progress,
        running,
        paused,
        start,
        load,
        resume,
        retryFailed,
        stop,
    };
}

export type CompendiumMediaController = ReturnType<typeof useCompendiumMedia>;
