'use client';

import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
    type CallBridge,
    type CallControls,
    EMPTY_PRESENCE,
    NO_CAMERAS,
} from './call-context';

import { getCallToken } from '@/lib/api/call';
import { ApiError } from '@/lib/api/client';
import { sessionKeys, useActiveSession } from '@/lib/hooks/sessions';
import type {
    CallCameraFeeds,
    CallPresence,
    CallStatus,
    CallToken,
} from '@/types/media/call';

type RoomHandlers = { toggleMic(): void; toggleCamera(): void };

export type CallNoticeKey =
    | 'call.micBlocked'
    | 'call.joinFailed'
    | 'call.dropped'
    | 'call.duplicate';

const grabMic = async (): Promise<MediaStreamTrack | null> => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
        });

        return stream.getAudioTracks()[0] ?? null;
    } catch {
        return null;
    }
};

export function useCallController(
    campaignId: string,
    { onNotice }: { onNotice?: (key: CallNoticeKey) => void } = {}
) {
    const queryClient = useQueryClient();

    const { data } = useActiveSession(campaignId);

    const sessionId = data?.session?.id ?? null;

    const [status, setStatus] = useState<CallStatus>('idle');

    const [cameras, setCameras] = useState<CallCameraFeeds>(NO_CAMERAS);

    const [room, setRoom] = useState<{
        token: CallToken;
        micTrack: MediaStreamTrack | null;
    } | null>(null);

    const [presence, setPresence] = useState<CallPresence>(EMPTY_PRESENCE);

    const statusRef = useRef<CallStatus>('idle');

    const attempt = useRef(0);

    const micTrack = useRef<MediaStreamTrack | null>(null);

    const handlers = useRef<RoomHandlers | null>(null);

    const notice = useRef(onNotice);

    useEffect(() => {
        notice.current = onNotice;
    });

    const changeStatus = useCallback((next: CallStatus) => {
        statusRef.current = next;
        setStatus(next);
    }, []);

    const releaseMic = useCallback(() => {
        micTrack.current?.stop();
        micTrack.current = null;
    }, []);

    const leave = useCallback(() => {
        attempt.current++;
        releaseMic();
        handlers.current = null;
        setRoom(null);
        setPresence(EMPTY_PRESENCE);
        changeStatus('idle');
    }, [changeStatus, releaseMic]);

    const join = useCallback(
        (opts?: { ready?: Promise<unknown> }) => {
            if (statusRef.current !== 'idle') return;

            changeStatus('connecting');

            const id = ++attempt.current;

            // must start inside the click gesture, before any await
            const mic = grabMic();

            void (async () => {
                const track = await mic;

                let startFailed = false;

                try {
                    if (id !== attempt.current) {
                        track?.stop();

                        return;
                    }

                    if (!track) notice.current?.('call.micBlocked');

                    try {
                        await opts?.ready;
                    } catch (error) {
                        startFailed = true;

                        throw error;
                    }

                    const token = await getCallToken(campaignId);

                    if (id !== attempt.current) {
                        track?.stop();

                        return;
                    }

                    micTrack.current = track;
                    setRoom({ token, micTrack: track });
                } catch (error) {
                    track?.stop();

                    if (id !== attempt.current) return;

                    const quiet =
                        error instanceof ApiError &&
                        (error.status === 403 || error.status === 409);

                    if (quiet)
                        void queryClient.invalidateQueries({
                            queryKey: sessionKeys.active(campaignId),
                        });

                    if (!quiet && !startFailed)
                        notice.current?.('call.joinFailed');

                    changeStatus('idle');
                }
            })();
        },
        [campaignId, changeStatus, queryClient]
    );

    const joinedSession = room?.token.sessionId ?? null;

    const seenSession = useRef<string | null>(null);

    const endJoined = useEffectEvent(() => leave());

    // a lagging query right after a DM start must not read as an ended session
    useEffect(() => {
        if (
            joinedSession &&
            seenSession.current === joinedSession &&
            sessionId !== joinedSession
        )
            endJoined();

        seenSession.current = sessionId;
    }, [joinedSession, sessionId]);

    useEffect(
        () => () => {
            attempt.current++;
            micTrack.current?.stop();
        },
        []
    );

    const toggleMic = useCallback(() => handlers.current?.toggleMic(), []);

    const toggleCamera = useCallback(
        () => handlers.current?.toggleCamera(),
        []
    );

    const video = room?.token.video ?? false;

    const availability = data?.call ?? null;

    const controls = useMemo<CallControls>(
        () => ({
            availability,
            status,
            video,
            join,
            leave,
            toggleMic,
            toggleCamera,
        }),
        [availability, status, video, join, leave, toggleMic, toggleCamera]
    );

    const bridge = useMemo<CallBridge>(
        () => ({
            setPresence,
            setStatus: changeStatus,
            setCameras,
            register: (h) => {
                handlers.current = h;
            },
            onDisconnected: (reason) => {
                leave();

                if (reason === 'error') notice.current?.('call.dropped');

                if (reason === 'duplicate') notice.current?.('call.duplicate');
            },
        }),
        [changeStatus, leave]
    );

    const feeds =
        video && (status === 'connected' || status === 'reconnecting')
            ? cameras
            : NO_CAMERAS;

    return { controls, presence, room, bridge, cameras: feeds };
}
