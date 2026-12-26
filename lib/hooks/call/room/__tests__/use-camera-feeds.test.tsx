// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { RoomEvent } from 'livekit-client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NO_CAMERAS } from '../../call-context';
import { useCameraFeeds } from '../use-camera-feeds';

import type { CallCameraFeeds } from '@/types/media/call';

const m = vi.hoisted(() => ({ tracks: [] as unknown[], useTracks: vi.fn() }));

vi.mock('@livekit/components-react', () => ({
    useTracks: (...args: unknown[]) => {
        m.useTracks(...args);

        return m.tracks;
    },
}));

afterEach(() => {
    cleanup();
    m.tracks = [];
    vi.clearAllMocks();
});

const video = () => ({ attach: vi.fn(), detach: vi.fn() });

const ref = (
    over: { muted?: boolean; subscribed?: boolean; track?: unknown } = {}
) => ({
    participant: { identity: 'u1', isLocal: false, metadata: '{"role":"dm"}' },
    publication: {
        isMuted: over.muted ?? false,
        isSubscribed: over.subscribed ?? true,
        videoTrack: over.track === undefined ? video() : over.track,
    },
});

const run = () => {
    const publish = vi.fn<(f: CallCameraFeeds) => void>();

    const hook = renderHook(() => useCameraFeeds(publish));

    const last = () => publish.mock.calls.at(-1)?.[0];

    return { ...hook, publish, last };
};

describe('useCameraFeeds', () => {
    it('listens only to publish/subscribe/mute events', () => {
        run();

        const opts = m.useTracks.mock.calls[0][1] as {
            updateOnlyOn: RoomEvent[];
        };

        expect(opts.updateOnlyOn).toContain(RoomEvent.TrackMuted);
        expect(opts.updateOnlyOn).not.toContain(
            RoomEvent.ActiveSpeakersChanged
        );
        expect(opts.updateOnlyOn).not.toContain(
            RoomEvent.ConnectionQualityChanged
        );
        expect(opts.updateOnlyOn).not.toContain(
            RoomEvent.ParticipantMetadataChanged
        );
    });

    it('publishes a feed per live camera and flags the DM from metadata', () => {
        const track = video();

        m.tracks = [ref({ track })];

        const { last } = run();

        expect(last()?.get('u1')?.isDM).toBe(true);
    });

    it('keeps the feed identity while the track is unchanged', () => {
        const track = video();

        m.tracks = [ref({ track })];

        const { last, rerender } = run();

        const first = last()?.get('u1');

        m.tracks = [ref({ track })];
        rerender();
        expect(last()?.get('u1')).toBe(first);
    });

    it('drops muted and unpublished cameras', () => {
        const track = video();

        m.tracks = [ref({ track })];

        const { last, rerender } = run();

        expect(last()?.size).toBe(1);

        m.tracks = [ref({ track, muted: true })];
        rerender();
        expect(last()?.size).toBe(0);

        m.tracks = [ref({ track })];
        rerender();
        expect(last()?.size).toBe(1);

        m.tracks = [ref({ track: null })];
        rerender();
        expect(last()?.size).toBe(0);
    });

    it('clears the feeds on unmount', () => {
        m.tracks = [ref()];

        const { last, unmount } = run();

        unmount();
        expect(last()).toBe(NO_CAMERAS);
    });
});
