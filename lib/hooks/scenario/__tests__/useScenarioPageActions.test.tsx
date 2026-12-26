// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as api from '@/lib/api/scenario';
import { ConfirmContext } from '@/lib/hooks/common';
import { scenarioKeys, useScenarioPageActions } from '@/lib/hooks/scenario';
import type { ScenarioPageSummary } from '@/types/campaign/scenario';

vi.mock('@/lib/api/scenario', () => ({
    createScenarioPage: vi.fn(),
    deleteScenarioPage: vi.fn(),
    reorderScenarioPages: vi.fn(),
    updateScenarioMeta: vi.fn(),
}));

const summary = (id: string, sortOrder: number): ScenarioPageSummary => ({
    id,
    kind: 'scene',
    arc: null,
    title: id,
    subtitle: null,
    status: 'draft',
    sortOrder,
    characterId: null,
    version: 1,
    updatedAt: '',
});

const PAGES = [summary('a', 1), summary('b', 4), summary('c', 9)];

const confirm = vi.fn(async () => true);

const setup = () => {
    const client = new QueryClient();

    client.setQueryData(scenarioKeys.list('camp'), PAGES);
    client.setQueryData(scenarioKeys.page('camp', 'a'), {
        ...PAGES[0],
        content: { legend: [], sections: [] },
    });

    const { result } = renderHook(() => useScenarioPageActions('camp'), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <ConfirmContext.Provider value={confirm}>
                    {children}
                </ConfirmContext.Provider>
            </QueryClientProvider>
        ),
    });

    const orders = () =>
        Object.fromEntries(
            (
                client.getQueryData<ScenarioPageSummary[]>(
                    scenarioKeys.list('camp')
                ) ?? []
            ).map((p) => [p.id, p.sortOrder])
        );

    return { client, result, orders };
};

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('moving a scenario page', () => {
    it('is one request with the whole order of the group', async () => {
        vi.mocked(api.reorderScenarioPages).mockResolvedValue([
            summary('b', 1),
            summary('a', 4),
        ]);

        const { client, result } = setup();

        await act(() => result.current.move('a', 1, PAGES));

        expect(vi.mocked(api.reorderScenarioPages).mock.calls).toEqual([
            ['camp', ['b', 'a', 'c']],
        ]);
        expect(api.updateScenarioMeta).not.toHaveBeenCalled();
        expect(
            client.getQueryData(scenarioKeys.page('camp', 'a'))
        ).toMatchObject({ sortOrder: 4 });
    });

    it('shows the new order at once and takes it back when the write fails', async () => {
        let fail: (e: Error) => void = () => {};

        vi.mocked(api.reorderScenarioPages).mockReturnValue(
            new Promise((_, reject) => {
                fail = reject;
            })
        );

        const { result, orders } = setup();

        let moving: Promise<void> = Promise.resolve();

        await act(async () => {
            moving = result.current.move('c', -1, PAGES);
        });
        expect(orders()).toEqual({ a: 1, c: 4, b: 9 });

        await act(async () => {
            fail(new Error('net'));
            await moving.catch(() => {});
        });
        expect(orders()).toEqual({ a: 1, b: 4, c: 9 });
        expect(confirm).toHaveBeenCalledOnce();
    });

    it('two quick moves are written one after another and the list is read once', async () => {
        const answers: (() => void)[] = [];

        vi.mocked(api.reorderScenarioPages).mockImplementation(
            () => new Promise((resolve) => answers.push(() => resolve([])))
        );

        const { client, result, orders } = setup();

        const refetch = vi.spyOn(client, 'invalidateQueries');

        await act(async () => {
            void result.current.move('a', 1, PAGES);
        });
        await act(async () => {
            void result.current.move('a', 1, [PAGES[1], PAGES[0], PAGES[2]]);
        });

        expect(orders()).toEqual({ b: 1, c: 4, a: 9 });
        expect(api.reorderScenarioPages).toHaveBeenCalledTimes(1);

        await act(async () => answers[0]());

        expect(
            vi.mocked(api.reorderScenarioPages).mock.calls.map(([, ids]) => ids)
        ).toEqual([
            ['b', 'a', 'c'],
            ['b', 'c', 'a'],
        ]);
        expect(refetch).not.toHaveBeenCalled();

        await act(async () => answers[1]());

        expect(refetch).toHaveBeenCalled();
    });

    it('does nothing at the edge of the group', async () => {
        const { result } = setup();

        await act(() => result.current.move('a', -1, PAGES));
        await act(() => result.current.move('c', 1, PAGES));

        expect(api.reorderScenarioPages).not.toHaveBeenCalled();
    });
});

describe('marking a scene played', () => {
    it('refetches the page instead of giving old content a newer version', async () => {
        vi.mocked(api.updateScenarioMeta).mockResolvedValue({
            ...summary('a', 1),
            status: 'played',
            version: 3,
        });

        const { client, result } = setup();

        const key = scenarioKeys.page('camp', 'a');

        await act(async () => {
            await result.current.updateMeta('a', { status: 'played' });
        });

        expect(client.getQueryData(key)).toMatchObject({ version: 1 });
        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    });
});
