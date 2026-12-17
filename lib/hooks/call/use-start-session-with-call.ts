'use client';

import { useCallback } from 'react';

import { useCall } from './call-context';

import { useStartSession } from '@/lib/hooks/sessions';

/** Starts the session and, when the call is available, joins it inside the same click. */
export function useStartSessionWithCall(campaignId: string) {
    const call = useCall();

    const start = useStartSession(campaignId);

    const canCall = !!call.availability?.voice;

    const run = useCallback(() => {
        if (!canCall) return start.mutate();

        const ready = start.mutateAsync();

        ready.catch(() => undefined);
        call.join({ ready });
    }, [canCall, start, call]);

    return { start: run, pending: start.isPending };
}
