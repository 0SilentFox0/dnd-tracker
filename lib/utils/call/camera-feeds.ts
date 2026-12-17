import type { CallCameraFeed, CallCameraFeeds } from '@/types/call';

export type CameraSource = {
    identity: string;
    isLocal: boolean;
    muted: boolean;
    subscribed: boolean;
    track: {
        attach(el: HTMLVideoElement): unknown;
        detach(el: HTMLVideoElement): unknown;
    } | null;
};

export function buildCameraFeeds(sources: readonly CameraSource[]): CallCameraFeeds {
    const feeds = new Map<string, CallCameraFeed>();

    for (const s of sources) {
        const { track } = s;

        if (!track || s.muted || !s.subscribed) continue;

        feeds.set(s.identity, {
            mirrored: s.isLocal,
            attach: (el) => {
                track.attach(el);

                return () => void track.detach(el);
            },
        });
    }

    return feeds;
}
