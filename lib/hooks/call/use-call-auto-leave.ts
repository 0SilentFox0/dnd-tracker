'use client';

import { useEffect, useRef } from 'react';

import { CALL_ALONE_LEAVE_MS, CALL_SILENCE_LEAVE_MS } from '@/lib/constants/media/call';

export function useCallAutoLeave(
    input: { connected: boolean; participants: number; lastSpeechAt: number },
    onLeave: (reason: 'alone' | 'silence') => void
): void {
    const { connected, participants, lastSpeechAt } = input;

    const leave = useRef(onLeave);

    const connectedAt = useRef(0);

    useEffect(() => {
        leave.current = onLeave;
    });

    useEffect(() => {
        if (connected) connectedAt.current = Date.now();
    }, [connected]);

    const alone = connected && participants <= 1;

    useEffect(() => {
        if (!alone) return;

        const timer = setTimeout(
            () => leave.current('alone'),
            CALL_ALONE_LEAVE_MS
        );

        return () => clearTimeout(timer);
    }, [alone]);

    useEffect(() => {
        if (!connected) return;

        const since = Math.max(lastSpeechAt, connectedAt.current);

        const timer = setTimeout(
            () => leave.current('silence'),
            Math.max(0, since + CALL_SILENCE_LEAVE_MS - Date.now())
        );

        return () => clearTimeout(timer);
    }, [connected, lastSpeechAt]);
}
