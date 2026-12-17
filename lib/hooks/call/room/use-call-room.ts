'use client';

import { useEffect, useState } from 'react';
import {
    DisconnectReason,
    type Participant,
    Room,
    RoomEvent,
    Track,
} from 'livekit-client';

import { CALL_ROOM_OPTIONS } from './room-options';

import type { CallBridge } from '@/lib/hooks/call/call-context';
import type { CallLeaveReason, CallPresence, CallToken } from '@/types/call';

const ENDED = new Set<DisconnectReason | undefined>([
    DisconnectReason.ROOM_DELETED,
    DisconnectReason.PARTICIPANT_REMOVED,
]);

const presenceOf = (room: Room, lastSpeechAt: number): CallPresence => {
    const me = room.localParticipant;

    return {
        participants: room.remoteParticipants.size + 1,
        speaking: room.activeSpeakers.length > 0,
        micOn: me.isMicrophoneEnabled,
        cameraOn: me.isCameraEnabled,
        lastSpeechAt,
    };
};

export function useCallRoom(input: {
    token: CallToken;
    micTrack: MediaStreamTrack | null;
    bridge: CallBridge;
}): Room {
    const { token, micTrack, bridge } = input;

    const [next] = useState(() => new Room(CALL_ROOM_OPTIONS));

    useEffect(() => {

        let cancelled = false;

        let lastSpeechAt = 0;

        const sync = () => {
            if (cancelled) return;

            if (next.activeSpeakers.length > 0) lastSpeechAt = Date.now();

            bridge.setPresence(presenceOf(next, lastSpeechAt));
        };

        const onMute = (_: unknown, p?: Participant) => {
            if (p) sync();
        };

        next
            .on(RoomEvent.ParticipantConnected, sync)
            .on(RoomEvent.ParticipantDisconnected, sync)
            .on(RoomEvent.ActiveSpeakersChanged, sync)
            .on(RoomEvent.TrackMuted, onMute)
            .on(RoomEvent.TrackUnmuted, onMute)
            .on(RoomEvent.LocalTrackPublished, sync)
            .on(RoomEvent.LocalTrackUnpublished, sync)
            .on(RoomEvent.Reconnecting, () => bridge.setStatus('reconnecting'))
            .on(RoomEvent.Reconnected, () => bridge.setStatus('connected'))
            .on(RoomEvent.Disconnected, (reason) => {
                if (cancelled) return;

                const why: CallLeaveReason = ENDED.has(reason)
                    ? 'sessionEnded'
                    : reason === DisconnectReason.CLIENT_INITIATED
                      ? 'user'
                      : reason === DisconnectReason.DUPLICATE_IDENTITY
                        ? 'duplicate'
                        : 'error';

                bridge.onDisconnected(why);
            });

        bridge.register({
            toggleMic: () =>
                void next.localParticipant
                    .setMicrophoneEnabled(!next.localParticipant.isMicrophoneEnabled)
                    .then(sync, () => undefined),
            toggleCamera: () => {
                if (!token.video) return;

                void next.localParticipant
                    .setCameraEnabled(!next.localParticipant.isCameraEnabled)
                    .then(sync, () => undefined);
            },
        });

        void (async () => {
            try {
                await next.connect(token.url, token.token);

                if (cancelled) return;

                if (micTrack)
                    await next.localParticipant.publishTrack(micTrack, {
                        source: Track.Source.Microphone,
                    });

                if (cancelled) return;

                bridge.setStatus('connected');
                sync();
            } catch {
                if (!cancelled) bridge.onDisconnected('error');
            }
        })();

        return () => {
            cancelled = true;
            void next.disconnect();
        };
    }, [next, token, micTrack, bridge]);

    return next;
}
