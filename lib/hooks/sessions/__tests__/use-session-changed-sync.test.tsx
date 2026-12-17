// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sessionKeys } from '../keys';
import { useSessionChangedSync } from '../use-session-changed-sync';

import { SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';

const captured = vi.hoisted(() => ({
    channel: null as string | null,
    handlers: {} as Record<string, (d: unknown) => void>,
}));

vi.mock('@/lib/hooks/auth', () => ({
    useSessionUser: () => ({ id: 'u1' }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    usePusherChannel: (
        channel: string | null,
        handlers: Record<string, (d: unknown) => void>
    ) => {
        captured.channel = channel;
        captured.handlers = handlers;
    },
}));

const setup = (onChange?: (e: unknown) => void) => {
    const queryClient = new QueryClient();

    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );

    renderHook(() => useSessionChangedSync('c1', onChange), { wrapper });

    return invalidate;
};

beforeEach(() => vi.clearAllMocks());

describe('useSessionChangedSync', () => {
    it('subscribes to the user notify channel', () => {
        setup();

        expect(captured.channel).toContain('u1');
        expect(Object.keys(captured.handlers)).toEqual([SESSION_CHANGED_EVENT]);
    });

    it('invalidates and calls onChange for its own campaign', () => {
        const onChange = vi.fn();

        const invalidate = setup(onChange);

        const event = { campaignId: 'c1', sessionId: 's1', active: true };

        captured.handlers[SESSION_CHANGED_EVENT](event);

        expect(invalidate).toHaveBeenCalledWith({
            queryKey: sessionKeys.all('c1'),
        });
        expect(onChange).toHaveBeenCalledWith(event);
    });

    it('ignores another campaign', () => {
        const onChange = vi.fn();

        const invalidate = setup(onChange);

        captured.handlers[SESSION_CHANGED_EVENT]({
            campaignId: 'other',
            sessionId: 's1',
            active: true,
        });

        expect(invalidate).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
    });

    it('ignores a malformed payload', () => {
        const onChange = vi.fn();

        const invalidate = setup(onChange);

        captured.handlers[SESSION_CHANGED_EVENT](null);
        captured.handlers[SESSION_CHANGED_EVENT]({ campaignId: 'c1' });

        expect(invalidate).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
    });
});
