// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sessionKeys } from '../keys';
import { useEndSession, useStartSession } from '../use-session-mutations';

import { endSession, startSession } from '@/lib/api/sessions';
import { worldKeys } from '@/lib/hooks/world/keys';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/api/sessions', () => ({
    startSession: vi.fn(),
    endSession: vi.fn(),
}));
vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({
    useOptionalNotify: () => vi.fn(),
}));

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

const invalidated = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.map((c) => (c[0] as { queryKey: unknown }).queryKey);

beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
});

describe('session mutations', () => {
    it('start invalidates game and world session keys', async () => {
        vi.mocked(startSession).mockResolvedValue({} as never);

        const spy = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(() => useStartSession('c1'), { wrapper });

        await act(async () => {
            await result.current.mutateAsync();
        });

        expect(startSession).toHaveBeenCalledWith('c1', {});
        expect(invalidated(spy)).toContainEqual(sessionKeys.all('c1'));
        expect(invalidated(spy)).toContainEqual(worldKeys.sessions('c1'));
    });

    it('end passes the reason and invalidates the same keys', async () => {
        vi.mocked(endSession).mockResolvedValue({} as never);

        const spy = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(() => useEndSession('c1'), { wrapper });

        await act(async () => {
            await result.current.mutateAsync({
                sessionId: 's1',
                reason: 'idle',
            });
        });

        expect(endSession).toHaveBeenCalledWith('c1', 's1', 'idle');
        expect(invalidated(spy)).toContainEqual(sessionKeys.all('c1'));
        expect(invalidated(spy)).toContainEqual(worldKeys.sessions('c1'));
    });
});
