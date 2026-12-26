// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { useCrudMutation } from '@/lib/hooks/common/save/useCrudMutation';

const notify = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({
    useOptionalNotify: () => notify,
}));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

async function failWith(error: Error) {
    const { result } = renderHook(
        () =>
            useCrudMutation({
                mutationFn: async () => {
                    throw error;
                },
                errorText: 'generic',
            }),
        { wrapper }
    );

    await act(() => result.current.mutateOk());
}

beforeEach(() => notify.mockClear());

describe('useCrudMutation: the notice of a failure', () => {
    it('shows why the server refused (409), not the generic text', async () => {
        await failWith(new ApiError('The hero is in a battle', 409, '/x'));

        expect(notify).toHaveBeenCalledWith('The hero is in a battle');
    });

    it('keeps the generic text for other failures', async () => {
        await failWith(new ApiError('Internal', 500, '/x'));

        expect(notify).toHaveBeenCalledWith('generic');
    });
});
