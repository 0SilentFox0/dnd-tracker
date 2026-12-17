// @vitest-environment happy-dom
import { StrictMode } from 'react';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCallRoom } from '../use-call-room';

import type { CallBridge } from '@/lib/hooks/call';

const lk = vi.hoisted(() => {
    const rooms: FakeRoom[] = [];

    const state = { failConnect: false };

    class FakeRoom {
        handlers = new Map<string, (...a: unknown[]) => void>();

        off = vi.fn((event: string, fn: (...a: unknown[]) => void) => {
            if (this.handlers.get(event) === fn) this.handlers.delete(event);

            return this;
        });

        remoteParticipants = new Map();

        activeSpeakers: unknown[] = [];

        connect = vi.fn(() =>
            state.failConnect
                ? Promise.reject(new Error('down'))
                : Promise.resolve()
        );

        disconnect = vi.fn().mockResolvedValue(undefined);

        localParticipant = {
            isMicrophoneEnabled: true,
            isCameraEnabled: false,
            publishTrack: vi.fn().mockResolvedValue(undefined),
            setMicrophoneEnabled: vi.fn().mockResolvedValue(undefined),
            setCameraEnabled: vi.fn().mockResolvedValue(undefined),
        };

        constructor() {
            rooms.push(this);
        }

        on(event: string, fn: (...a: unknown[]) => void) {
            this.handlers.set(event, fn);

            return this;
        }
    }

    return { rooms, state, FakeRoom };
});

vi.mock('livekit-client', () => ({
    Room: lk.FakeRoom,
    RoomEvent: {
        ParticipantConnected: 'pc',
        ParticipantDisconnected: 'pd',
        ActiveSpeakersChanged: 'as',
        TrackMuted: 'tm',
        TrackUnmuted: 'tu',
        LocalTrackPublished: 'lp',
        LocalTrackUnpublished: 'lu',
        Reconnecting: 'rc',
        Reconnected: 'rd',
        Disconnected: 'dc',
    },
    DisconnectReason: {
        ROOM_DELETED: 4,
        PARTICIPANT_REMOVED: 3,
        CLIENT_INITIATED: 1,
        DUPLICATE_IDENTITY: 2,
    },
    Track: { Source: { Microphone: 'microphone' } },
}));

const bridge = (): CallBridge => ({
    setPresence: vi.fn(),
    setStatus: vi.fn(),
    setCameras: vi.fn(),
    register: vi.fn(),
    onDisconnected: vi.fn(),
});

const token = {
    token: 't',
    url: 'wss://x',
    video: false,
    sessionId: 's1',
};

beforeEach(() => {
    lk.rooms.length = 0;
    lk.state.failConnect = false;
});

afterEach(cleanup);

describe('useCallRoom', () => {
    it('connects, publishes the pre-grabbed mic once and reports connected', async () => {
        const b = bridge();

        const mic = {} as MediaStreamTrack;

        const { unmount } = renderHook(() =>
            useCallRoom({ token, micTrack: mic, bridge: b })
        );

        await waitFor(() => expect(b.setStatus).toHaveBeenCalledWith('connected'));

        const [room] = lk.rooms;

        expect(room.connect).toHaveBeenCalledWith('wss://x', 't');
        expect(room.localParticipant.publishTrack).toHaveBeenCalledTimes(1);
        expect(room.localParticipant.publishTrack).toHaveBeenCalledWith(mic, {
            source: 'microphone',
        });

        unmount();
        expect(room.disconnect).toHaveBeenCalled();
    });

    it('ROOM_DELETED is a normal session end', async () => {
        const b = bridge();

        renderHook(() => useCallRoom({ token, micTrack: null, bridge: b }));

        await waitFor(() => expect(b.setStatus).toHaveBeenCalled());

        lk.rooms[0].handlers.get('dc')?.(4);

        expect(b.onDisconnected).toHaveBeenCalledWith('sessionEnded');
    });

    it('a failed connect leaves with an error', async () => {
        lk.state.failConnect = true;

        const b = bridge();

        renderHook(() => useCallRoom({ token, micTrack: null, bridge: b }));

        await waitFor(() =>
            expect(b.onDisconnected).toHaveBeenCalledWith('error')
        );
    });

    it('a network drop is an error and another tab is a duplicate', async () => {
        const b = bridge();

        renderHook(() => useCallRoom({ token, micTrack: null, bridge: b }));

        await waitFor(() => expect(b.setStatus).toHaveBeenCalled());

        lk.rooms[0].handlers.get('dc')?.(9);
        expect(b.onDisconnected).toHaveBeenLastCalledWith('error');

        lk.rooms[0].handlers.get('dc')?.(2);
        expect(b.onDisconnected).toHaveBeenLastCalledWith('duplicate');

        lk.rooms[0].handlers.get('dc')?.(1);
        expect(b.onDisconnected).toHaveBeenLastCalledWith('user');
    });

    it('survives a StrictMode restart: listeners removed, mic kept live and republished', async () => {
        const b = bridge();

        const stop = vi.fn();

        const mic = { stop } as unknown as MediaStreamTrack;

        const { unmount } = renderHook(
            () => useCallRoom({ token, micTrack: mic, bridge: b }),
            { wrapper: StrictMode }
        );

        await waitFor(() =>
            expect(lk.rooms.some((r) => r.connect.mock.calls.length > 0)).toBe(
                true
            )
        );

        const room = lk.rooms.find((r) => r.connect.mock.calls.length > 0);

        if (!room) throw new Error('no room connected');

        await waitFor(() =>
            expect(room.localParticipant.publishTrack).toHaveBeenCalledTimes(1)
        );

        expect(room.off).toHaveBeenCalledTimes(10);
        expect(room.disconnect).toHaveBeenCalledWith(false);
        expect(stop).not.toHaveBeenCalled();
        expect(room.handlers.size).toBe(10);

        unmount();

        expect(room.handlers.size).toBe(0);
    });
});
