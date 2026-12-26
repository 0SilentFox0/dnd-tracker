// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_CAMERAS } from '../call-context';
import { useCallController } from '../use-call-controller';

import * as api from '@/lib/api/call';
import { ApiError } from '@/lib/api/client';
import type { CallCameraFeeds } from '@/types/media/call';

vi.mock('@/lib/api/call');

const state = vi.hoisted(() => ({
    data: undefined as unknown,
}));

vi.mock('@/lib/hooks/sessions', () => ({
    sessionKeys: { active: (id: string) => ['sessions', id, 'active'] },
    useActiveSession: () => ({ data: state.data }),
}));

const active = (id: string | null) => ({
    session: id && { id, name: 'N', startedAt: '2026-12-17T10:00:00Z' },
    call: { configured: true, voice: true, video: false },
});

const token = { token: 't', url: 'wss://x', video: false, sessionId: 's1' };

const track = () => ({ stop: vi.fn() }) as unknown as MediaStreamTrack;

const setMic = (impl: () => Promise<unknown>) => {
    const getUserMedia = vi.fn(impl);

    Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia },
    });

    return getUserMedia;
};

let invalidate: ReturnType<typeof vi.spyOn>;

const setup = (onNotice = vi.fn()) => {
    const client = new QueryClient();

    invalidate = vi.spyOn(client, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const hook = renderHook(() => useCallController('c1', { onNotice }), {
        wrapper,
    });

    return { ...hook, onNotice };
};

const flush = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => {
    vi.useFakeTimers();
    state.data = active('s1');
    vi.mocked(api.getCallToken).mockResolvedValue(token);
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('useCallController', () => {
    it('grabs the mic synchronously and fetches the token only after ready resolves', async () => {
        const mic = track();

        const getUserMedia = setMic(async () => ({
            getAudioTracks: () => [mic],
        }));

        let resolveReady!: () => void;

        const ready = new Promise<void>((r) => (resolveReady = r));

        const { result } = setup();

        act(() => result.current.controls.join({ ready }));

        expect(getUserMedia).toHaveBeenCalledOnce();
        expect(result.current.controls.status).toBe('connecting');

        await flush();

        expect(api.getCallToken).not.toHaveBeenCalled();

        resolveReady();
        await flush();

        expect(api.getCallToken).toHaveBeenCalledWith('c1');
        expect(result.current.room).toEqual({ token, micTrack: mic });
    });

    it('a denied mic still joins listen-only and notices', async () => {
        setMic(async () => {
            throw new Error('denied');
        });

        const { result, onNotice } = setup();

        act(() => result.current.controls.join());
        await flush();

        expect(onNotice).toHaveBeenCalledWith('call.micBlocked');
        expect(result.current.room).toEqual({ token, micTrack: null });
    });

    it('409 returns to idle and stops the mic without a notice', async () => {
        const mic = track();

        setMic(async () => ({ getAudioTracks: () => [mic] }));
        vi.mocked(api.getCallToken).mockRejectedValue(
            new ApiError('no session', 409, '/x')
        );

        const { result, onNotice } = setup();

        act(() => result.current.controls.join());
        await flush();

        expect(result.current.controls.status).toBe('idle');
        expect(result.current.room).toBeNull();
        expect(mic.stop).toHaveBeenCalled();
        expect(onNotice).not.toHaveBeenCalled();
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: ['sessions', 'c1', 'active'],
        });
    });

    it('other failures notice and go idle', async () => {
        setMic(async () => ({ getAudioTracks: () => [track()] }));
        vi.mocked(api.getCallToken).mockRejectedValue(new Error('boom'));

        const { result, onNotice } = setup();

        act(() => result.current.controls.join());
        await flush();

        expect(onNotice).toHaveBeenCalledWith('call.joinFailed');
        expect(result.current.controls.status).toBe('idle');
    });

    it('leaves when the active session ends while connected', async () => {
        const mic = track();

        setMic(async () => ({ getAudioTracks: () => [mic] }));

        const { result, rerender } = setup();

        act(() => result.current.controls.join());
        await flush();
        rerender();

        expect(result.current.room).not.toBeNull();

        state.data = active(null);
        rerender();

        expect(result.current.room).toBeNull();
        expect(result.current.controls.status).toBe('idle');
        expect(mic.stop).toHaveBeenCalled();
    });

    it('does not leave when the query lags behind a fresh DM start', async () => {
        state.data = active(null);
        setMic(async () => ({ getAudioTracks: () => [track()] }));

        const { result, rerender } = setup();

        act(() => result.current.controls.join());
        await flush();
        rerender();

        expect(result.current.room).not.toBeNull();

        state.data = active('s1');
        rerender();

        expect(result.current.room).not.toBeNull();
    });

    it('leave clears the room and stops the mic', async () => {
        const mic = track();

        setMic(async () => ({ getAudioTracks: () => [mic] }));

        const { result } = setup();

        act(() => result.current.controls.join());
        await flush();
        act(() => result.current.controls.leave());

        expect(result.current.room).toBeNull();
        expect(mic.stop).toHaveBeenCalled();
    });

    it('forwards toggles to the registered room handlers', async () => {
        const { result } = setup();

        const h = { toggleMic: vi.fn(), toggleCamera: vi.fn() };

        act(() => result.current.controls.toggleMic());
        act(() => result.current.bridge.register(h));
        act(() => result.current.controls.toggleMic());
        act(() => result.current.controls.toggleCamera());

        expect(h.toggleMic).toHaveBeenCalledOnce();
        expect(h.toggleCamera).toHaveBeenCalledOnce();
    });

    it.each([
        ['error', 'call.dropped'],
        ['duplicate', 'call.duplicate'],
    ] as const)(
        'a %s disconnect leaves and notices %s',
        async (reason, key) => {
            setMic(async () => ({ getAudioTracks: () => [track()] }));

            const { result, onNotice } = setup();

            act(() => result.current.controls.join());
            await flush();

            act(() => result.current.bridge.onDisconnected(reason));

            expect(result.current.controls.status).toBe('idle');
            expect(onNotice).toHaveBeenCalledWith(key);
        }
    );

    it('user and session-end disconnects stay silent', async () => {
        setMic(async () => ({ getAudioTracks: () => [track()] }));

        const { result, onNotice } = setup();

        act(() => result.current.controls.join());
        await flush();

        act(() => result.current.bridge.onDisconnected('user'));
        act(() => result.current.bridge.onDisconnected('sessionEnded'));

        expect(onNotice).not.toHaveBeenCalled();
    });

    it('a failed session start returns to idle without a joinFailed notice', async () => {
        setMic(async () => ({ getAudioTracks: () => [track()] }));

        const { result, onNotice } = setup();

        const ready = Promise.reject(new Error('start failed'));

        ready.catch(() => undefined);

        act(() => result.current.controls.join({ ready }));
        await flush();

        expect(result.current.controls.status).toBe('idle');
        expect(onNotice).not.toHaveBeenCalledWith('call.joinFailed');
        expect(api.getCallToken).not.toHaveBeenCalled();
    });

    describe('camera feeds gate', () => {
        const feeds: CallCameraFeeds = new Map([
            ['u1', { attach: () => () => {}, mirrored: false, isDM: false }],
        ]);

        const joined = async (video: boolean) => {
            setMic(async () => ({ getAudioTracks: () => [track()] }));
            vi.mocked(api.getCallToken).mockResolvedValue({ ...token, video });

            const hook = setup();

            act(() => hook.result.current.controls.join());
            await flush();
            act(() => {
                hook.result.current.bridge.setStatus('connected');
                hook.result.current.bridge.setCameras(feeds);
            });

            return hook;
        };

        it('hands out feeds while connected with video', async () => {
            const { result } = await joined(true);

            expect(result.current.cameras).toBe(feeds);
        });

        it('keeps feeds while reconnecting', async () => {
            const { result } = await joined(true);

            act(() => result.current.bridge.setStatus('reconnecting'));
            expect(result.current.cameras).toBe(feeds);
        });

        it('hands out nothing without video', async () => {
            const { result } = await joined(false);

            expect(result.current.cameras).toBe(NO_CAMERAS);
        });

        it('clears feeds after leaving', async () => {
            const { result } = await joined(true);

            act(() => result.current.controls.leave());
            expect(result.current.cameras).toBe(NO_CAMERAS);
        });
    });
});
