'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParticipants, useRoomContext, useTracks } from '@livekit/components-react';
import { RoomEvent, Track, type VideoTrack } from 'livekit-client';

import { CALL_MAX_TILES } from '@/lib/constants/media/call';
import { isDmMetadata } from '@/lib/utils/call/camera-feeds';

export type CallTileView = {
    id: string;
    name: string;
    isLocal: boolean;
    isDM: boolean;
    speaking: boolean;
    micMuted: boolean;
    cameraTrack: VideoTrack | null;
    lastSpokeAt: number;
};

export function useCallTiles(): CallTileView[] {
    const room = useRoomContext();

    const participants = useParticipants();

    const cameras = useTracks([Track.Source.Camera]);

    const [spoke, setSpoke] = useState<Record<string, number>>({});

    useEffect(() => {
        const onSpeakers = (speakers: { identity: string }[]) => {
            const now = Date.now();

            setSpoke((prev) => ({
                ...prev,
                ...Object.fromEntries(speakers.map((s) => [s.identity, now])),
            }));
        };

        const onLeft = (p: { identity: string }) =>
            setSpoke((prev) => {
                if (!(p.identity in prev)) return prev;

                const { [p.identity]: _gone, ...rest } = prev;

                return rest;
            });

        room.on(RoomEvent.ActiveSpeakersChanged, onSpeakers);
        room.on(RoomEvent.ParticipantDisconnected, onLeft);

        return () => {
            room.off(RoomEvent.ActiveSpeakersChanged, onSpeakers);
            room.off(RoomEvent.ParticipantDisconnected, onLeft);
        };
    }, [room]);

    return useMemo(
        () =>
            participants.slice(0, CALL_MAX_TILES).map((p) => {
                const camera = cameras.find(
                    (t) =>
                        t.participant.identity === p.identity &&
                        t.publication?.isSubscribed !== false &&
                        !t.publication?.isMuted
                );

                return {
                    id: p.identity,
                    name: p.name || p.identity,
                    isLocal: p.isLocal,
                    isDM: isDmMetadata(p.metadata),
                    speaking: p.isSpeaking,
                    micMuted: !p.isMicrophoneEnabled,
                    cameraTrack: camera?.publication?.videoTrack ?? null,
                    lastSpokeAt: spoke[p.identity] ?? 0,
                };
            }),
        [participants, cameras, spoke]
    );
}
