'use client';

import { useEffect, useMemo } from 'react';
import { useTracks } from '@livekit/components-react';
import { Track } from 'livekit-client';

import { NO_CAMERAS } from '@/lib/hooks/call/call-context';
import { buildCameraFeeds } from '@/lib/utils/call/camera-feeds';
import type { CallCameraFeeds } from '@/types/call';

export function useCameraFeeds(publish: (feeds: CallCameraFeeds) => void): void {
    const cameras = useTracks([Track.Source.Camera]);

    const feeds = useMemo(
        () =>
            buildCameraFeeds(
                cameras.map((c) => ({
                    identity: c.participant.identity,
                    isLocal: c.participant.isLocal,
                    muted: !!c.publication?.isMuted,
                    subscribed: c.publication?.isSubscribed !== false,
                    track: c.publication?.videoTrack ?? null,
                }))
            ),
        [cameras]
    );

    useEffect(() => {
        publish(feeds);
    }, [feeds, publish]);

    useEffect(() => () => publish(NO_CAMERAS), [publish]);
}
