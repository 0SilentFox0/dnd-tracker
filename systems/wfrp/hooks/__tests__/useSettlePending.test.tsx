// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const notify = vi.hoisted(() => vi.fn());

vi.mock('@/systems/wfrp/api/pending', () => ({
    postPendingSettle: vi.fn(),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useOptionalNotify: () => notify,
}));

import { ApiError } from '@/lib/api/client';
import { postPendingSettle } from '@/systems/wfrp/api/pending';
import { useSettlePending } from '@/systems/wfrp/hooks/useSettlePending';

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
        client={
            new QueryClient({ defaultOptions: { mutations: { retry: false } } })
        }
    >
        {children}
    </QueryClientProvider>
);

it('shows the server text of a settle rejected by a running battle', async () => {
    vi.mocked(postPendingSettle).mockRejectedValueOnce(
        new ApiError('In battle', 409, '/u', { error: 'In battle' })
    );

    const { result } = renderHook(() => useSettlePending('c', 'h'), {
        wrapper,
    });

    expect(await act(() => result.current.mutateOk())).toBe(false);
    expect(notify).toHaveBeenLastCalledWith('In battle');
});
