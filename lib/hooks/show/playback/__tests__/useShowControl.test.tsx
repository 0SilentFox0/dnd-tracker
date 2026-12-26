// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useShowControl } from '../useShowControl';

import { ApiError } from '@/lib/api/client';
import { sendShow } from '@/lib/api/show';
import { showKeys } from '@/lib/hooks/show/keys';
import type { ShowCommand } from '@/types/media/show';

vi.mock('@/lib/api/show', () => ({ sendShow: vi.fn() }));

function setup() {
    const client = new QueryClient();

    const invalidate = vi.spyOn(client, 'invalidateQueries');

    const onFailure = vi.fn();

    const { result } = renderHook(() => useShowControl('c1', onFailure), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
    });

    return { send: (cmd: ShowCommand) => result.current.send(cmd), invalidate, onFailure };
}

describe('useShowControl errors', () => {
    beforeEach(() => {
        vi.mocked(sendShow).mockReset();
    });

    it.each(['next', 'prev'] as const)(
        '409 on %s is silent: no toast, state refetched, no retry',
        async (action) => {
            vi.mocked(sendShow).mockRejectedValue(new ApiError('conflict', 409, '/x'));

            const h = setup();

            expect(await h.send({ action })).toBe(false);
            expect(h.onFailure).not.toHaveBeenCalled();
            expect(h.invalidate).toHaveBeenCalledWith({
                queryKey: showKeys.state('c1'),
            });
            expect(sendShow).toHaveBeenCalledTimes(1);
        }
    );

    it('409 on another command still reports', async () => {
        vi.mocked(sendShow).mockRejectedValue(new ApiError('conflict', 409, '/x'));

        const h = setup();

        expect(await h.send({ action: 'curtain' })).toBe(false);
        expect(h.onFailure).toHaveBeenCalledTimes(1);
    });

    it('500 on next reports', async () => {
        vi.mocked(sendShow).mockRejectedValue(new ApiError('boom', 500, '/x'));

        const h = setup();

        expect(await h.send({ action: 'next' })).toBe(false);
        expect(h.onFailure).toHaveBeenCalledTimes(1);
    });
});
