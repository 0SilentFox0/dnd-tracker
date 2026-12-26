'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MAX_SOUND_SECONDS } from '@/lib/constants/media/soundboard';

export type RecorderState = 'idle' | 'recording' | 'ready' | 'denied' | 'error';

const TICK_MS = 100;

export const isRecorderSupported = (): boolean =>
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia;

const pickFormat = () =>
    MediaRecorder.isTypeSupported?.('audio/mp4')
        ? { mime: 'audio/mp4', type: 'audio/mp4', ext: 'm4a' }
        : { mime: 'audio/webm;codecs=opus', type: 'audio/webm', ext: 'webm' };

interface Session {
    recorder: MediaRecorder | null;
    stream: MediaStream | null;
    timers: { tick?: number; cap?: number };
    /** a permission answered after leaving must not start the microphone */
    attempt: number;
}

function clearTimers(session: Session) {
    window.clearInterval(session.timers.tick);
    window.clearTimeout(session.timers.cap);
    session.timers = {};
}

const stopTracks = (stream: MediaStream | null) =>
    stream?.getTracks().forEach((track) => track.stop());

function releaseTracks(session: Session) {
    stopTracks(session.stream);
    session.stream = null;
}

/** Gives the recording up: nothing of it is reported any more */
function discard(session: Session) {
    session.attempt++;
    clearTimers(session);

    if (session.recorder) {
        session.recorder.onstop = null;

        if (session.recorder.state === 'recording') session.recorder.stop();

        session.recorder = null;
    }

    releaseTracks(session);
}

function createRecorder(media: MediaStream, onFile: (file: File) => void) {
    const format = pickFormat();

    const chunks: Blob[] = [];

    const rec = new MediaRecorder(media, { mimeType: format.mime });

    rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
    };

    rec.onstop = () =>
        onFile(new File(chunks, `rec.${format.ext}`, { type: format.type }));

    return rec;
}

export function useSoundRecorder(): {
    supported: boolean;
    state: RecorderState;
    elapsedMs: number;
    start(): Promise<void>;
    stop(): void;
    result: File | null;
    reset(): void;
} {
    const [state, setState] = useState<RecorderState>('idle');

    const [elapsedMs, setElapsedMs] = useState(0);

    const [result, setResult] = useState<File | null>(null);

    const session = useRef<Session>({
        recorder: null,
        stream: null,
        timers: {},
        attempt: 0,
    });

    const stop = useCallback(() => {
        const { recorder } = session.current;

        clearTimers(session.current);

        if (recorder?.state === 'recording') recorder.stop();
    }, []);

    const reset = useCallback(() => {
        discard(session.current);
        setResult(null);
        setElapsedMs(0);
        setState('idle');
    }, []);

    const start = useCallback(async () => {
        if (!isRecorderSupported()) return;

        const mine = ++session.current.attempt;

        let media: MediaStream;

        try {
            media = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (error) {
            if (mine !== session.current.attempt) return;

            setState(
                error instanceof Error && error.name === 'NotAllowedError'
                    ? 'denied'
                    : 'error'
            );

            return;
        }

        if (mine !== session.current.attempt) return stopTracks(media);

        try {
            const rec = createRecorder(media, (file) => {
                clearTimers(session.current);
                releaseTracks(session.current);
                setResult(file);
                setState('ready');
            });

            session.current.stream = media;
            session.current.recorder = rec;
            setResult(null);
            setElapsedMs(0);
            rec.start();
            setState('recording');

            const startedAt = Date.now();

            session.current.timers.tick = window.setInterval(
                () => setElapsedMs(Date.now() - startedAt),
                TICK_MS
            );
            session.current.timers.cap = window.setTimeout(
                stop,
                MAX_SOUND_SECONDS * 1000
            );
        } catch {
            stopTracks(media);
            setState('error');
        }
    }, [stop]);

    useEffect(() => {
        const current = session.current;

        return () => discard(current);
    }, []);

    return {
        supported: isRecorderSupported(),
        state,
        elapsedMs,
        start,
        stop,
        result,
        reset,
    };
}
