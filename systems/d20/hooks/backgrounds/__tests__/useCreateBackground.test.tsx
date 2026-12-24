// @vitest-environment happy-dom
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { backgroundKeys } from '../keys';
import { useCreateBackground } from '../useBackgrounds';

import { createBackground } from '@/systems/d20/api/backgrounds';

vi.mock('@/systems/d20/api/backgrounds', () => ({
    createBackground: vi.fn(),
    getBackgrounds: vi.fn(),
}));

describe('useCreateBackground', () => {
    it('puts the created background into the cached list before the refetch lands', async () => {
        vi.mocked(createBackground).mockResolvedValue({
            id: 'new',
            name: 'Sage',
        } as never);

        const client = new QueryClient();

        client.setQueryData(backgroundKeys.list('c1'), [{ id: 'old' }]);

        const wrapper = ({ children }: { children: ReactNode }) =>
            createElement(QueryClientProvider, { client }, children);

        const { result } = renderHook(() => useCreateBackground('c1'), {
            wrapper,
        });

        const seen: string[] = [];

        await act(async () => {
            await result.current.mutateAsync(
                { name: 'Sage' } as never,
                {
                    onSuccess: () =>
                        seen.push(
                            ...(
                                client.getQueryData<{ id: string }[]>(
                                    backgroundKeys.list('c1')
                                ) ?? []
                            ).map((b) => b.id)
                        ),
                } as never
            );
        });

        expect(seen).toEqual(['old', 'new']);
    });
});
