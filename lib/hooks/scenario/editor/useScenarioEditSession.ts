'use client';

import { useCallback, useRef, useState } from 'react';

import { createFormCarry } from './usePageForm';

import type { ScenarioPage } from '@/types/campaign/scenario';

type Draft = {
    flush: () => Promise<boolean>;
    hasUnsavedChanges?: () => boolean;
    /** Flushes (or asks to leave with unsaved changes) and exits. */
    finish?: () => Promise<void>;
};

export function useScenarioEditSession() {
    const [base, setBase] = useState<ScenarioPage | null>(null);

    const draftRef = useRef<Draft | null>(null);

    const [formCarry] = useState(createFormCarry);

    const onDraftReady = useCallback((d: Draft) => {
        draftRef.current = d;
    }, []);

    const flush = useCallback(
        async () => (draftRef.current ? draftRef.current.flush() : true),
        []
    );

    const stop = useCallback(() => {
        draftRef.current = null;
        formCarry.set(null);
        setBase(null);
    }, [formCarry]);

    // the only way out of edit mode from the UI
    const finish = useCallback(async () => {
        const leave = draftRef.current?.finish;

        if (leave) await leave();
        else stop();
    }, [stop]);

    // remount the editor from the applied page so its draft carries the new version — no 409 on the next autosave
    const rebase = useCallback((next: ScenarioPage) => {
        if (!draftRef.current?.hasUnsavedChanges?.())
            setBase((cur) => (cur ? next : cur));
    }, []);

    return {
        base,
        start: setBase,
        formCarry,
        stop,
        onDraftReady,
        flush,
        finish,
        rebase,
    };
}

export type ScenarioEditSession = ReturnType<typeof useScenarioEditSession>;
