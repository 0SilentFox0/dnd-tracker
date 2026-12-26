import type { CallCameraFeed, CallCameraFeeds } from '@/types/media/call';

type CameraTrack = {
    attach(el: HTMLVideoElement): unknown;
    detach(el: HTMLVideoElement): unknown;
};

export type CameraSource = {
    identity: string;
    isLocal: boolean;
    isDM: boolean;
    muted: boolean;
    subscribed: boolean;
    track: CameraTrack | null;
};

export type CameraFeedCache = Map<
    string,
    { track: CameraTrack; feed: CallCameraFeed }
>;

export const isDmMetadata = (metadata: string | undefined): boolean => {
    try {
        return JSON.parse(metadata ?? '{}')?.role === 'dm';
    } catch {
        return false;
    }
};

export const sameFeeds = (a: CallCameraFeeds, b: CallCameraFeeds): boolean =>
    a.size === b.size && [...a].every(([id, feed]) => b.get(id) === feed);

/** `cache` keeps a feed identity-stable while its track is unchanged, so videos don't re-attach. */
export function buildCameraFeeds(
    sources: readonly CameraSource[],
    cache: CameraFeedCache = new Map()
): CallCameraFeeds {
    const feeds = new Map<string, CallCameraFeed>();

    for (const s of sources) {
        const { track } = s;

        if (!track || s.muted || !s.subscribed) continue;

        const hit = cache.get(s.identity);

        const feed =
            hit &&
            hit.track === track &&
            hit.feed.mirrored === s.isLocal &&
            hit.feed.isDM === s.isDM
                ? hit.feed
                : {
                      mirrored: s.isLocal,
                      isDM: s.isDM,
                      attach: (el: HTMLVideoElement) => {
                          track.attach(el);

                          return () => void track.detach(el);
                      },
                  };

        cache.set(s.identity, { track, feed });
        feeds.set(s.identity, feed);
    }

    for (const id of cache.keys()) if (!feeds.has(id)) cache.delete(id);

    return feeds;
}
