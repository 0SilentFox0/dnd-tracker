// @vitest-environment happy-dom
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { useAssistantIntents } from '@/lib/hooks/ai/assistant/useAssistantIntents';

const channel = vi.hoisted(() => ({
    name: null as string | null,
    events: {} as Record<string, (data: unknown) => void>,
    subscribed: () => {},
}));

vi.mock('@/lib/hooks/auth', () => ({ useSessionUser: () => ({ id: 'dm' }) }));
vi.mock('@/lib/hooks/common', () => ({
    usePusherChannel: (
        name: string,
        events: Record<string, (data: unknown) => void>,
        callbacks: { onSubscribed: () => void }
    ) => {
        channel.name = name;
        channel.events = events;
        channel.subscribed = callbacks.onSubscribed;
    },
}));

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('a subscribed review asks on the signal and only slowly on its own', async () => {
    vi.useFakeTimers();

    const fetchMock = vi.fn(async (url: string) =>
        Response.json(url.includes('/ai/proposals') ? [] : { items: [] })
    );

    vi.stubGlobal('fetch', fetchMock);

    const client = new QueryClient();

    renderHook(() => useAssistantIntents('c1'), {
        wrapper: ({ children }: { children: ReactNode }) =>
            createElement(QueryClientProvider, { client }, children),
    });

    const asked = () =>
        fetchMock.mock.calls.filter(([url]) => url.includes('/intents?')).length;

    await act(async () => channel.subscribed());
    await act(() => vi.advanceTimersByTimeAsync(1));

    expect(channel.name).toBe('private-notify-dm');
    expect(asked()).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(asked()).toBe(1);

    await act(async () => {
        channel.events['assistant-intents-changed']({ campaignId: 'c1' });
        await vi.advanceTimersByTimeAsync(1);
    });
    expect(asked()).toBe(2);

    await act(() => vi.advanceTimersByTimeAsync(121_000));
    expect(asked()).toBe(3);

    client.clear();
});
