// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import * as api from '@/lib/api/scenario';
import { scenarioKeys, useScenarioDraft } from '@/lib/hooks/scenario';
import { locationPageKeys } from '@/lib/hooks/world';
import type { ScenarioPage } from '@/types/campaign/scenario';

vi.mock('@/lib/hooks/common/confirm/useUnsavedChangesGuard', () => ({
    useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(),
    getScenarioPage: vi.fn(),
}));

const page: ScenarioPage = {
    id: 'p1',
    kind: 'scene',
    arc: null,
    title: 't',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version: 1,
    updatedAt: '',
    content: { legend: [], sections: [] },
};

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

const rename = (title: string) => (c: ScenarioPage['content']) => ({
    ...c,
    legend: [{ kind: 'read' as const, label: title }],
});

describe('useScenarioDraft', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('debounce 1.5 с і один PUT з expectedVersion', async () => {
        vi.mocked(api.saveScenarioContent).mockResolvedValue({ version: 2 });

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        act(() => result.current.setContent(rename('ab')));
        expect(result.current.state).toBe('dirty');

        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(api.saveScenarioContent).toHaveBeenCalledTimes(1);
        expect(api.saveScenarioContent).toHaveBeenCalledWith('c', 'p1', {
            expectedVersion: 1,
            content: rename('ab')(page.content),
        });
        expect(result.current.state).toBe('saved');
    });

    it('збереження сторінки інвалідує кеш сторінок локацій кампанії', async () => {
        vi.mocked(api.saveScenarioContent).mockResolvedValue({ version: 2 });

        const client = new QueryClient();

        const spy = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(spy).toHaveBeenCalledWith({
            queryKey: locationPageKeys.all('c'),
            refetchType: 'none',
        });
    });

    it('правка під час збереження йде другим PUT з новою версією', async () => {
        let resolveFirst: (v: { version: number }) => void = () => {};

        vi.mocked(api.saveScenarioContent)
            .mockImplementationOnce(
                () => new Promise((r) => (resolveFirst = r))
            )
            .mockResolvedValueOnce({ version: 3 });

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));
        act(() => result.current.setContent(rename('ab')));
        await act(async () => resolveFirst({ version: 2 }));
        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(api.saveScenarioContent).toHaveBeenCalledTimes(2);
        expect(vi.mocked(api.saveScenarioContent).mock.calls[1][2]).toEqual({
            expectedVersion: 2,
            content: rename('ab')(page.content),
        });
        expect(result.current.content.legend[0].label).toBe('ab');
    });

    it('409 → conflict, локальні зміни лишаються, далі PUT не шлються до reload', async () => {
        vi.mocked(api.saveScenarioContent).mockRejectedValue(
            new ApiError('conflict', 409, '/x')
        );

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(result.current.state).toBe('conflict');
        expect(result.current.content.legend[0].label).toBe('a');

        act(() => result.current.setContent(rename('ab')));
        await act(async () => vi.advanceTimersByTimeAsync(3000));

        let flushed: boolean | undefined;

        await act(async () => {
            flushed = await result.current.flush();
        });

        expect(flushed).toBe(false);
        expect(api.saveScenarioContent).toHaveBeenCalledTimes(1);
        expect(result.current.content.legend[0].label).toBe('ab');
    });

    it('flush чекає PUT, що вже летить, і дозберігає хвіст', async () => {
        let resolveFirst: (v: { version: number }) => void = () => {};

        vi.mocked(api.saveScenarioContent)
            .mockImplementationOnce(
                () => new Promise((r) => (resolveFirst = r))
            )
            .mockResolvedValueOnce({ version: 3 });

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));
        act(() => result.current.setContent(rename('ab')));

        let done = false;

        const flushing = act(async () => {
            await result.current.flush();
            done = true;
        });

        expect(done).toBe(false);
        resolveFirst({ version: 2 });
        await flushing;

        expect(api.saveScenarioContent).toHaveBeenCalledTimes(2);
        expect(result.current.state).toBe('saved');
    });

    it('мережева помилка → error, flush повторює', async () => {
        vi.mocked(api.saveScenarioContent)
            .mockRejectedValueOnce(new Error('net'))
            .mockResolvedValueOnce({ version: 2 });

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));
        expect(result.current.state).toBe('error');

        let flushed: boolean | undefined;

        await act(async () => {
            flushed = await result.current.flush();
        });

        expect(flushed).toBe(true);
        expect(result.current.state).toBe('saved');
    });

    it('flush повертає false, якщо повторне збереження знову не вдалось', async () => {
        vi.mocked(api.saveScenarioContent).mockRejectedValue(new Error('net'));

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));

        let flushed: boolean | undefined;

        await act(async () => {
            flushed = await result.current.flush();
        });

        expect(flushed).toBe(false);
        expect(result.current.state).toBe('error');
        expect(result.current.error).toEqual({
            message: 'scenario.draft.notSaved',
            retryable: true,
        });
    });

    it('413 → повідомлення сервера без повтору', async () => {
        vi.mocked(api.saveScenarioContent).mockRejectedValue(
            new ApiError('Сторінка завелика', 413, '/x')
        );

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper,
        });

        act(() => result.current.setContent(rename('a')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(result.current.state).toBe('error');
        expect(result.current.error).toEqual({
            message: 'Сторінка завелика',
            retryable: false,
        });
    });

    it('a version restored after a flush reaches the draft without a conflict', async () => {
        vi.mocked(api.saveScenarioContent).mockResolvedValue({ version: 2 });

        const client = new QueryClient();

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        });

        client.setQueryData(scenarioKeys.page('c', 'p1'), page);
        act(() => result.current.setContent(rename('mine')));
        await act(async () => void (await result.current.flush()));

        const restored = rename('old')(page.content);

        await act(async () => {
            client.setQueryData(scenarioKeys.page('c', 'p1'), {
                ...page,
                version: 3,
                content: restored,
            });
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(result.current.state).toBe('saved');
        expect(result.current.content).toEqual(restored);
    });
});

it('lateOlderCacheSnapshotCannotRollBackSavedEditor', async () => {
    const client = new QueryClient();

    client.setQueryData(['scenario-page', 'c', 'p1'], page);

    const wrap = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    vi.mocked(api.saveScenarioContent).mockResolvedValueOnce({ version: 2 });

    const { result } = renderHook(() => useScenarioDraft('c', page), {
        wrapper: wrap,
    });

    act(() => result.current.setContent(rename('Збережений локальний текст')));
    await act(() => result.current.flush());
    act(() => client.setQueryData(['scenario-page', 'c', 'p1'], page));
    expect(result.current.content.legend[0]?.label).toBe(
        'Збережений локальний текст'
    );
    expect(result.current.state).toBe('saved');
});

describe('a newer version from outside', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    const key = scenarioKeys.page('c', 'p1');

    const mount = () => {
        const client = new QueryClient();

        client.setQueryData(key, page);

        const { result } = renderHook(() => useScenarioDraft('c', page), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        });

        const arrive = (version: number, title: string) =>
            act(async () => {
                client.setQueryData(key, {
                    ...page,
                    version,
                    content: rename(title)(page.content),
                });
                await vi.advanceTimersByTimeAsync(0);
            });

        return { client, result, arrive };
    };

    const startSave = async (
        result: ReturnType<typeof mount>['result'],
        title: string
    ) => {
        let resolve: (v: { version: number }) => void = () => {};

        vi.mocked(api.saveScenarioContent).mockImplementationOnce(
            () =>
                new Promise((r) => {
                    resolve = r;
                })
        );
        act(() => result.current.setContent(rename(title)));
        await act(async () => vi.advanceTimersByTimeAsync(1500));
        expect(result.current.state).toBe('saving');

        return (version: number) => act(async () => resolve({ version }));
    };

    it('replaces a clean draft', async () => {
        const { result, arrive } = mount();

        await arrive(2, 'theirs');

        expect(result.current.state).toBe('saved');
        expect(result.current.content.legend[0].label).toBe('theirs');
    });

    it('is a conflict with local edits, and nothing is sent', async () => {
        const { result, arrive } = mount();

        act(() => result.current.setContent(rename('mine')));
        await arrive(2, 'theirs');
        await act(async () => vi.advanceTimersByTimeAsync(3000));

        expect(result.current.state).toBe('conflict');
        expect(result.current.content.legend[0].label).toBe('mine');
        expect(api.saveScenarioContent).not.toHaveBeenCalled();
    });

    it('is a conflict when it is newer than the save under way', async () => {
        const { client, result, arrive } = mount();

        const finish = await startSave(result, 'mine');

        await arrive(3, 'theirs');
        await finish(2);

        expect(result.current.state).toBe('conflict');
        expect(result.current.content.legend[0].label).toBe('mine');
        expect(client.getQueryData(key)).toMatchObject({ version: 3 });
    });

    it('is our own when a refetch overtakes the reply to the save', async () => {
        const { result, arrive } = mount();

        const finish = await startSave(result, 'mine');

        await arrive(2, 'mine');
        await finish(2);
        expect(result.current.state).toBe('saved');

        vi.mocked(api.saveScenarioContent).mockResolvedValueOnce({
            version: 3,
        });
        act(() => result.current.setContent(rename('mine, longer')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));

        expect(
            vi.mocked(api.saveScenarioContent).mock.lastCall?.[2]
        ).toMatchObject({ expectedVersion: 2 });
        expect(result.current.state).toBe('saved');
    });
});

describe('a meta save that marks the scene played', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    const scene: ScenarioPage = {
        ...page,
        content: {
            legend: [],
            sections: [
                { id: 's1', title: 'a', played: false, rows: [] },
            ],
        },
    };

    async function run(replyVersion: number) {
        vi.mocked(api.saveScenarioContent).mockResolvedValue({
            version: replyVersion + 1,
        });

        const client = new QueryClient();

        const key = scenarioKeys.page('c', 'p1');

        client.setQueryData(key, scene);

        const { result } = renderHook(
            () => useScenarioDraft('c', scene),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        let reply = () => {};

        let held: Promise<unknown> = Promise.resolve();

        await act(async () => {
            held = result.current.hold(true, async () => {
                await new Promise<void>((resolve) => {
                    reply = resolve;
                });
                client.setQueryData(key, {
                    ...scene,
                    version: replyVersion,
                });

                return { version: replyVersion };
            });
        });

        act(() => result.current.setContent(rename('typed')));
        await act(async () => vi.advanceTimersByTimeAsync(1500));
        expect(api.saveScenarioContent).not.toHaveBeenCalled();

        await act(async () => {
            reply();
            await held;
            await vi.advanceTimersByTimeAsync(0);
        });

        return result;
    }

    it('autosave waits, takes the new version and keeps the played marks', async () => {
        const result = await run(2);

        expect(result.current.state).toBe('saved');
        expect(api.saveScenarioContent).toHaveBeenCalledWith('c', 'p1', {
            expectedVersion: 2,
            content: {
                legend: [{ kind: 'read', label: 'typed' }],
                sections: [
                    { id: 's1', title: 'a', played: true, rows: [] },
                ],
            },
        });
    });

    it('a bigger version step is someone else: still a conflict', async () => {
        const result = await run(3);

        expect(result.current.state).toBe('conflict');
        expect(api.saveScenarioContent).not.toHaveBeenCalled();
    });
});
