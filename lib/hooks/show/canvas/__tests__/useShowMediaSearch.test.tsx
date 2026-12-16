// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useShowMediaSearch } from '../useShowMediaSearch';

import { searchShowMedia } from '@/lib/api/show';
import { SEARCH_DEBOUNCE_MS } from '@/lib/hooks/common';
import { showKeys } from '@/lib/hooks/show/keys';

vi.mock('@/lib/api/show', () => ({ searchShowMedia: vi.fn() }));

const option = { type: 'unit', id: 'u', label: 'Imp', imageUrl: 'a' } as const;

describe('useShowMediaSearch', () => {
    let client: QueryClient;

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ shouldAdvanceTime: true });
        client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        vi.mocked(searchShowMedia).mockResolvedValue([option]);
    });

    afterEach(() => vi.useRealTimers());

    it('debounces the query and caches under the key factory', async () => {
        const { result, rerender } = renderHook(
            ({ q }) => useShowMediaSearch('c1', q, true),
            { wrapper, initialProps: { q: '' } }
        );

        await waitFor(() => expect(result.current.options).toEqual([option]));

        rerender({ q: ' im ' });

        expect(searchShowMedia).toHaveBeenCalledTimes(1);

        await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS + 10));

        await waitFor(() =>
            expect(searchShowMedia).toHaveBeenLastCalledWith('c1', {
                q: 'im',
            })
        );
        expect(client.getQueryData(showKeys.media('c1', 'im'))).toEqual([
            option,
        ]);
    });

    it('does not fetch while disabled', () => {
        renderHook(() => useShowMediaSearch('c1', '', false), { wrapper });

        expect(searchShowMedia).not.toHaveBeenCalled();
    });

    it('lookup asks for the ref and returns the first row or null', async () => {
        const { result } = renderHook(
            () => useShowMediaSearch('c1', '', false),
            { wrapper }
        );

        expect(await result.current.lookup({ type: 'unit', id: 'u' })).toEqual(
            option
        );
        expect(searchShowMedia).toHaveBeenCalledWith('c1', { ref: 'unit:u' });

        vi.mocked(searchShowMedia).mockResolvedValue([]);

        expect(
            await result.current.lookup({ type: 'unit', id: 'gone' })
        ).toBeNull();
    });
});
