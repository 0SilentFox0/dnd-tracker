// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePlayerAudioValue } from '../usePlayerAudio';

vi.mock('@/lib/hooks/music', () => ({
    useMusicLibrary: () => ({ tracks: [], isLoading: false }),
}));

afterEach(cleanup);

const host = {
    campaignId: 'c',
    isDM: false,
    queryKey: ['audio'],
    seed: null,
    fetch: () => new Promise<never>(() => undefined),
    send: vi.fn(),
    onFailure: vi.fn(),
};

const mount = (client: QueryClient) =>
    renderHook(() => usePlayerAudioValue(host), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
    });

describe('usePlayerAudioValue sound unlock', () => {
    it('stays unlocked for the next player of the same tab only', () => {
        const client = new QueryClient();

        const first = mount(client);

        expect(first.result.current.value.sound.unlocked).toBe(false);
        act(() => first.result.current.value.sound.unlock());
        first.unmount();

        expect(mount(client).result.current.value.sound.unlocked).toBe(true);
        expect(
            mount(new QueryClient()).result.current.value.sound.unlocked
        ).toBe(false);
    });
});
