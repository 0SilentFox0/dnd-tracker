'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTracks } from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';

import { NO_CAMERAS } from '@/lib/hooks/call/call-context';
import {
    buildCameraFeeds,
    type CameraFeedCache,
    isDmMetadata,
    sameFeeds,
} from '@/lib/utils/call/camera-feeds';
import type { CallCameraFeeds } from '@/types/media/call';

const FEED_EVENTS = [
    RoomEvent.ParticipantConnected,
    RoomEvent.ParticipantDisconnected,
    RoomEvent.TrackPublished,
    RoomEvent.TrackUnpublished,
    RoomEvent.TrackSubscribed,
    RoomEvent.TrackUnsubscribed,
    RoomEvent.TrackMuted,
    RoomEvent.TrackUnmuted,
    RoomEvent.LocalTrackPublished,
    RoomEvent.LocalTrackUnpublished,
];

export function useCameraFeeds(
    publish: (feeds: CallCameraFeeds) => void
): void {
    const cameras = useTracks([Track.Source.Camera], {
        updateOnlyOn: FEED_EVENTS,
    });

    const [cache] = useState<CameraFeedCache>(() => new Map());

    const last = useRef<CallCameraFeeds>(NO_CAMERAS);

    const feeds = useMemo(
        () =>
            buildCameraFeeds(
                cameras.map((c) => ({
                    identity: c.participant.identity,
                    isLocal: c.participant.isLocal,
                    isDM: isDmMetadata(c.participant.metadata),
                    muted: !!c.publication?.isMuted,
                    subscribed: c.publication?.isSubscribed !== false,
                    track: c.publication?.videoTrack ?? null,
                })),
                cache
            ),
        [cameras, cache]
    );

    useEffect(() => {
        if (sameFeeds(last.current, feeds)) return;

        last.current = feeds;

        publish(feeds);
    }, [feeds, publish]);

    useEffect(() => () => publish(NO_CAMERAS), [publish]);
}
