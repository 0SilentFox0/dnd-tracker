// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import {
    QueryClient,
    QueryClientProvider,
    useQuery,
} from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useCrudMutation } from '@/lib/hooks/common/save/useCrudMutation';

const KEY = ['sheet', 'c1'] as const;

function setup(awaitInvalidation: boolean) {
    const client = new QueryClient();

    let release: () => void = () => {};

    let fetches = 0;

    const queryFn = () => {
        fetches += 1;

        return fetches === 1
            ? Promise.resolve('old')
            : new Promise<string>(
                  (resolve) => (release = () => resolve('fresh'))
              );
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const hook = renderHook(
        () => ({
            query: useQuery({ queryKey: KEY, queryFn }),
            mutation: useCrudMutation({
                mutationFn: async () => 'ok',
                invalidateKeys: [KEY],
                awaitInvalidation,
            }),
        }),
        { wrapper }
    );

    return { client, hook, release: () => release() };
}

describe('useCrudMutation', () => {
    it('awaitInvalidation: mutateAsync resolves after the invalidated query refetched', async () => {
        const { client, hook, release } = setup(true);

        await act(async () => {
            await client.refetchQueries({ queryKey: KEY });
        });

        let done = false;

        const pending = hook.result.current.mutation
            .mutateAsync()
            .then(() => (done = true));

        await act(async () => {
            await new Promise((r) => setTimeout(r, 10));
        });
        expect(done).toBe(false);

        await act(async () => {
            release();
            await pending;
        });
        expect(client.getQueryData(KEY)).toBe('fresh');
    });

    it('without it mutateAsync does not wait for the refetch', async () => {
        const { client, hook } = setup(false);

        await act(async () => {
            await client.refetchQueries({ queryKey: KEY });
        });

        await act(async () => {
            await hook.result.current.mutation.mutateAsync();
        });
        expect(client.getQueryData(KEY)).toBe('old');
    });

    it.each([
        ['one scope: the next mutation starts after the answer', 'units:c', 1],
        ['no scope: both start at once', undefined, 2],
    ])('%s', async (_, id, startedAtOnce) => {
        const started: string[] = [];

        const first = Promise.withResolvers<void>();

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={new QueryClient()}>
                {children}
            </QueryClientProvider>
        );

        const { result } = renderHook(
            () =>
                useCrudMutation({
                    mutationFn: async (name: string) => {
                        started.push(name);

                        if (name === 'a') await first.promise;
                    },
                    ...(id && { scope: { id } }),
                }),
            { wrapper }
        );

        await act(async () => {
            const both = [
                result.current.mutateOk('a'),
                result.current.mutateOk('b'),
            ];

            await new Promise((r) => setTimeout(r, 10));
            expect(started).toHaveLength(startedAtOnce);
            first.resolve();
            await Promise.all(both);
        });
        expect(started).toEqual(['a', 'b']);
    });

    it('a failed mutation does not hold the ones behind it', async () => {
        const client = new QueryClient();

        const { result } = renderHook(
            () =>
                useCrudMutation({
                    mutationFn: async (ok: boolean) => {
                        if (!ok) throw new Error('offline');
                    },
                    scope: { id: 'units:c' },
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        await act(async () => {
            expect(
                await Promise.all([
                    result.current.mutateOk(false),
                    result.current.mutateOk(true),
                ])
            ).toEqual([false, true]);
        });
    });
});
