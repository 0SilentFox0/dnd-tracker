// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ process: vi.fn() }));

vi.mock('@/lib/api/compendium', () => ({ processCompendiumMedia: h.process }));

import { useCompendiumMedia } from '../useCompendiumMedia';

import { featKeys } from '@/lib/hooks/feats/keys';
import { unitKeys } from '@/lib/hooks/units/keys';
import type { MediaProgress } from '@/types/content/compendium-import';

const progress = (pending: number, saved = 0): MediaProgress => ({
    runId: 'r',
    total: 2,
    saved,
    failed: 0,
    skipped: 0,
    pending,
    retryable: 0,
    failures: [],
});

let client: QueryClient;

const mount = () =>
    renderHook(() => useCompendiumMedia('c'), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        ),
    });

const isStale = (queryKey: readonly unknown[]) =>
    client.getQueryState(queryKey)?.isInvalidated;

beforeEach(() => {
    h.process.mockReset();
    client = new QueryClient();
    client.setQueryData(unitKeys.detail('c', 'u'), {});
    client.setQueryData(featKeys.list('c'), []);
});

afterEach(cleanup);

describe('useCompendiumMedia', () => {
    it('stored images refresh the kinds of the import, not the others', async () => {
        h.process.mockResolvedValueOnce(progress(0, 2));

        const { result } = mount();

        act(() => result.current.start(progress(2), ['units']));
        await waitFor(() => expect(result.current.running).toBe(false));

        expect(isStale(unitKeys.detail('c', 'u'))).toBe(true);
        expect(isStale(featKeys.list('c'))).toBe(false);
    });

    it('a run opened from the journal refreshes its kinds when resumed', async () => {
        h.process.mockResolvedValueOnce(progress(0, 2));

        const { result } = mount();

        act(() => result.current.load(progress(2), ['units']));
        act(() => result.current.resume());
        await waitFor(() => expect(result.current.running).toBe(false));

        expect(isStale(unitKeys.detail('c', 'u'))).toBe(true);
    });

    it('images stored before the DM left the page are not lost for the lists', async () => {
        h.process
            .mockResolvedValueOnce(progress(1, 1))
            .mockImplementationOnce(
                (_id: string, _body: unknown, signal: AbortSignal) =>
                    new Promise((_resolve, reject) => {
                        signal.addEventListener('abort', () =>
                            reject(new Error('aborted'))
                        );
                    })
            );

        const { result, unmount } = mount();

        act(() => result.current.start(progress(2), ['units']));
        await waitFor(() => expect(h.process).toHaveBeenCalledTimes(2));
        unmount();

        await waitFor(() =>
            expect(isStale(unitKeys.detail('c', 'u'))).toBe(true)
        );
    });
});
