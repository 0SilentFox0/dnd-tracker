// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
    createAiThread: vi.fn(),
    getAiThreads: vi.fn(() => Promise.resolve([])),
    patchAiThread: vi.fn(),
}));

vi.mock('@/lib/api/ai', () => api);

import { useAiThreads } from '@/lib/hooks/ai/chat/useAiThreads';

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

const body = {
    mode: 'scenario',
    scenarioPageId: null,
    provider: 'anthropic',
} as const;

describe('useAiThreads create', () => {
    it('makes one thread for a double click', async () => {
        api.createAiThread.mockImplementation(() =>
            Promise.resolve({ id: 't' })
        );

        const { result } = renderHook(() => useAiThreads('c'), { wrapper });

        let answers: unknown[] = [];

        await act(async () => {
            answers = await Promise.all([
                result.current.create(body),
                result.current.create(body),
            ]);
        });

        expect(api.createAiThread).toHaveBeenCalledTimes(1);
        expect(answers).toEqual([{ id: 't' }, null]);
    });

    it('a refused create answers null and frees the button', async () => {
        api.createAiThread.mockClear();
        api.createAiThread.mockRejectedValue(new Error('no'));

        const { result } = renderHook(() => useAiThreads('c'), { wrapper });

        await act(async () => {
            expect(await result.current.create(body)).toBeNull();
            expect(await result.current.create(body)).toBeNull();
        });

        expect(api.createAiThread).toHaveBeenCalledTimes(2);
    });
});
