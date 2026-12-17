// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import {
    QueryClient,
    QueryClientProvider,
    useMutation,
} from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSessionIdleWatch } from '../use-session-idle-watch';

import { ApiError } from '@/lib/api/client';
import * as api from '@/lib/api/sessions';

vi.mock('@/lib/api/sessions');
vi.mock('@/lib/hooks/auth', () => ({ useSessionUser: () => null }));

const START = new Date('2026-12-17T10:00:00Z');

const session = { id: 's1', startedAt: START.toISOString() };

const minutes = (n: number) =>
    act(() => vi.advanceTimersByTimeAsync(n * 60_000));

const setup = (callParticipants = 0) => {
    const client = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    renderHook(() => useSessionIdleWatch('c1', session, callParticipants), {
        wrapper,
    });

    return { client, wrapper };
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    vi.mocked(api.endSession).mockResolvedValue({
        id: 's1',
        name: 'S',
        startedAt: session.startedAt,
        endedAt: null,
        endReason: 'idle',
    });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('useSessionIdleWatch', () => {
    it('does not call the network before 15 idle minutes', async () => {
        setup();

        await minutes(14);

        expect(api.endSession).not.toHaveBeenCalled();
    });

    it('people in the call count as activity', async () => {
        setup(2);

        await minutes(40);

        expect(api.endSession).not.toHaveBeenCalled();
    });

    it('ends the session as idle after 15 minutes', async () => {
        setup();

        await minutes(15);

        expect(api.endSession).toHaveBeenCalledTimes(1);
        expect(api.endSession).toHaveBeenCalledWith('c1', 's1', 'idle');
    });

    it('a successful mutation resets the idle timer', async () => {
        const { wrapper } = setup();

        await minutes(10);

        const { result } = renderHook(
            () => useMutation({ mutationFn: async () => 'ok' }),
            { wrapper }
        );

        await act(() => result.current.mutateAsync());

        await minutes(10);

        expect(api.endSession).not.toHaveBeenCalled();

        await minutes(5);

        expect(api.endSession).toHaveBeenCalledTimes(1);
    });

    it('adopts lastActivityAt from a 409 and retries later', async () => {
        vi.mocked(api.endSession).mockRejectedValueOnce(
            new ApiError('not idle', 409, '/end', {
                lastActivityAt: new Date(
                    START.getTime() + 15 * 60_000
                ).toISOString(),
            })
        );
        setup();

        await minutes(15);

        expect(api.endSession).toHaveBeenCalledTimes(1);

        await minutes(10);

        expect(api.endSession).toHaveBeenCalledTimes(1);

        await minutes(5);

        expect(api.endSession).toHaveBeenCalledTimes(2);
    });
});
