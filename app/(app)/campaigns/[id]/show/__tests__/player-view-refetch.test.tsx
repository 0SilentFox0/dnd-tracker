// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ShowPageClient } from '../page-client';

import { renderWithConfirm as render } from '@/lib/i18n/test/render-uk';

const calls = vi.hoisted(() => ({ urls: [] as string[] }));

const deck = {
    id: 'd1',
    title: 'T',
    slides: [{ id: 'slide-0001', imageUrl: 'https://x.supabase.co/a.webp' }],
};

vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    if ((init?.method ?? 'GET') === 'GET') calls.urls.push(url);

    const body = /\/decks\/d1(\?|$)/.test(url)
        ? deck
        : url.includes('sound-library')
          ? { sounds: [], presets: [] }
          : [];

    return Promise.resolve(
        new Response(JSON.stringify(body), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        })
    );
});

vi.mock('@/lib/hooks/show', async (orig) => ({
    ...(await orig<object>()),
    usePusherShowSync: () => undefined,
    useShowState: () => ({
        show: {
            deckId: 'd1',
            deckTitle: 'T',
            slide: deck.slides[0],
            nextImageUrl: null,
            audio: null,
            seq: 1,
        },
    }),
    useShowControl: () => ({ send: vi.fn(), pending: false }),
    useShowKeys: () => undefined,
    useShowAudioHost: () => ({}),
}));

vi.mock('@/components/audio/AudioDock', () => ({ AudioDock: () => <div /> }));
vi.mock('@/components/dice/DiceRoller', () => ({ DiceRoller: () => <div /> }));
vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string }) => <img src={p.src} alt={p.alt} />,
}));

const flush = async () => {
    for (let i = 0; i < 5; i++)
        await act(() => new Promise((r) => setTimeout(r, 0)));
};

beforeEach(() => {
    calls.urls = [];
    window.sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('1280'),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('player view toggle keeps the console cache', () => {
    it('no console GETs after a P round-trip past staleTime', async () => {
        render(
            <QueryClientProvider
                client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
            >
                <ShowPageClient campaignId="c1" isDM userId="u1" />
            </QueryClientProvider>
        );
        await flush();

        expect(calls.urls.length).toBeGreaterThan(0);

        calls.urls = [];
        vi.setSystemTime(Date.now() + 61_000);

        for (let i = 0; i < 2; i++) {
            act(() => void fireEvent.keyDown(window, { code: 'KeyP', key: 'p' }));
            await flush();
        }

        expect(calls.urls).toEqual([]);
    });
});
