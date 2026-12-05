// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useResetDemo } from '@/lib/hooks/demo/useResetDemo';

const mocks = vi.hoisted(() => ({
    refresh: vi.fn(),
    resetDemo: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: mocks.refresh }),
}));

vi.mock('@/lib/api/demo', () => ({ resetDemo: mocks.resetDemo }));

describe('useResetDemo', () => {
    beforeEach(() => {
        mocks.refresh.mockReset();
        mocks.resetDemo.mockReset().mockResolvedValue(undefined);
    });

    it('drops cached campaign data and refreshes the server tree after reset', async () => {
        const queryClient = new QueryClient();

        queryClient.setQueryData(['campaign', 'c1'], { name: 'Old name' });

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        );

        const { result } = renderHook(() => useResetDemo('c1'), { wrapper });

        await result.current.mutateAsync();

        await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
        expect(mocks.resetDemo).toHaveBeenCalledWith('c1');
        expect(queryClient.getQueryData(['campaign', 'c1'])).toBeUndefined();
    });
});
