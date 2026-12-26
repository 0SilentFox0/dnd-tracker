/**
 * @vitest-environment happy-dom
 */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    getUiLayout: vi.fn(),
    handlers: {} as Record<string, (data: unknown) => void>,
    reconnect: () => {},
}));

vi.mock('@/lib/api/battle-interface', () => ({ getUiLayout: m.getUiLayout }));
vi.mock('@/lib/hooks/common/usePusherChannel', () => ({
    usePusherChannel: (_: string, handlers: typeof m.handlers) => {
        m.handlers = handlers;
    },
    usePusherConnection: (_: unknown, onReconnect: () => void) => {
        m.reconnect = onReconnect;
    },
}));

import { uiLayoutKeys, useUiLayout, useUiLayoutSync } from '../index';

const view = (version: number) => ({ version, layout: null });

function setup(seed?: number) {
    const client = new QueryClient();

    if (seed !== undefined)
        client.setQueryData(uiLayoutKeys.view('c1'), view(seed));

    const hook = renderHook(
        () => {
            useUiLayoutSync('c1', 'private-battle-b1');

            return useUiLayout('c1');
        },
        {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        }
    );

    return hook;
}

const push = (version: number) =>
    act(async () => {
        m.handlers['battle-ui'](view(version));
    });

const setVisibility = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', {
        value: state,
        configurable: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
};

describe('useUiLayoutSync', () => {
    afterEach(cleanup);

    beforeEach(() => {
        vi.clearAllMocks();
        m.getUiLayout.mockResolvedValue(view(9));
    });

    it('makes no request on first open with seeded data', () => {
        const { result } = setup(3);

        expect(result.current.version).toBe(3);
        expect(m.getUiLayout).not.toHaveBeenCalled();
    });

    it('applies a newer view without a request and ignores older ones', async () => {
        const { result } = setup(3);

        await push(5);
        await waitFor(() => expect(result.current.version).toBe(5));

        await push(4);
        await push(5);
        expect(result.current.version).toBe(5);
        expect(m.getUiLayout).not.toHaveBeenCalled();
    });

    it('re-reads after a reconnect', async () => {
        const { result } = setup(3);

        await act(async () => m.reconnect());

        await waitFor(() => expect(result.current.version).toBe(9));
        expect(m.getUiLayout).toHaveBeenCalledTimes(1);
    });

    it('re-reads only after a long time hidden', async () => {
        const now = vi.spyOn(Date, 'now');

        setup(3);

        now.mockReturnValue(1_000);
        setVisibility('hidden');
        now.mockReturnValue(5_000);
        await act(async () => setVisibility('visible'));
        expect(m.getUiLayout).not.toHaveBeenCalled();

        now.mockReturnValue(10_000);
        setVisibility('hidden');
        now.mockReturnValue(30_000);
        await act(async () => setVisibility('visible'));
        expect(m.getUiLayout).toHaveBeenCalledTimes(1);

        now.mockRestore();
    });
});
