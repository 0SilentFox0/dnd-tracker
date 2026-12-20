// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCallTiles } from '../use-call-tiles';

const m = vi.hoisted(() => {
    const handlers = new Map<string, (arg: unknown) => void>();

    const room = {
        on: vi.fn((e: string, fn: (arg: unknown) => void) => handlers.set(e, fn)),
        off: vi.fn((e: string) => handlers.delete(e)),
    };

    const participant = (identity: string, extra = {}) => ({
        identity,
        name: identity.toUpperCase(),
        isLocal: false,
        metadata: JSON.stringify({ role: 'player' }),
        isSpeaking: false,
        isMicrophoneEnabled: true,
        ...extra,
    });

    return { handlers, room, participant, people: [] as unknown[], cameras: [] as unknown[] };
});

vi.mock('livekit-client', () => ({
    RoomEvent: {
        ActiveSpeakersChanged: 'as',
        ParticipantDisconnected: 'pd',
    },
    Track: { Source: { Camera: 'camera' } },
}));
vi.mock('@livekit/components-react', () => ({
    useRoomContext: () => m.room,
    useParticipants: () => m.people,
    useTracks: () => m.cameras,
}));

afterEach(() => {
    cleanup();
    m.handlers.clear();
});

describe('useCallTiles', () => {
    it('maps participants and attaches only a live subscribed camera', () => {
        const track = {};

        m.people = [m.participant('a'), m.participant('b')];
        m.cameras = [
            {
                participant: { identity: 'a' },
                publication: { isSubscribed: true, isMuted: false, videoTrack: track },
            },
            {
                participant: { identity: 'b' },
                publication: { isSubscribed: true, isMuted: true, videoTrack: {} },
            },
        ];

        const { result } = renderHook(() => useCallTiles());

        expect(result.current.map((t) => t.cameraTrack)).toEqual([track, null]);
        expect(result.current[0].name).toBe('A');
    });

    it('records when someone spoke and forgets them once they leave', () => {
        m.people = [m.participant('a')];
        m.cameras = [];

        const { result } = renderHook(() => useCallTiles());

        expect(result.current[0].lastSpokeAt).toBe(0);

        act(() => m.handlers.get('as')?.([{ identity: 'a' }]));

        expect(result.current[0].lastSpokeAt).toBeGreaterThan(0);

        act(() => m.handlers.get('pd')?.({ identity: 'a' }));

        expect(result.current[0].lastSpokeAt).toBe(0);
    });
});
