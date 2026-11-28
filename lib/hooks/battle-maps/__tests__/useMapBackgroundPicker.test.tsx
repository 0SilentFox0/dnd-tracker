// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMapBackgroundPicker } from '../useMapBackgroundPicker';

import { getBattleMap } from '@/lib/api/battle-maps';

vi.mock('../useBattleMaps', () => ({
    useBattleMaps: () => ({ data: [{ id: 'm1', name: 'Cave' }] }),
}));
vi.mock('@/lib/api/battle-maps', () => ({ getBattleMap: vi.fn() }));

const client = new QueryClient();

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
    client.clear();
    vi.mocked(getBattleMap).mockReset();
});

describe('useMapBackgroundPicker', () => {
    it('returns the background of the picked map', async () => {
        vi.mocked(getBattleMap).mockResolvedValue({
            map: { background: 'https://x.test/a.webp' },
        } as never);

        const { result } = renderHook(() => useMapBackgroundPicker('c1'), {
            wrapper,
        });

        let url: string | null = null;

        await act(async () => {
            url = await result.current.pick('m1');
        });

        expect(url).toBe('https://x.test/a.webp');
        expect(result.current.failed).toBe(false);
        expect(result.current.maps).toHaveLength(1);
    });

    it('flags a map without a background', async () => {
        vi.mocked(getBattleMap).mockResolvedValue({
            map: { background: null },
        } as never);

        const { result } = renderHook(() => useMapBackgroundPicker('c1'), {
            wrapper,
        });

        await act(async () => {
            await result.current.pick('m1');
        });

        expect(result.current.failed).toBe(true);
    });

    it('flags a failed fetch', async () => {
        vi.mocked(getBattleMap).mockRejectedValue(new Error('boom'));

        const { result } = renderHook(() => useMapBackgroundPicker('c1'), {
            wrapper,
        });

        let url: string | null = 'x';

        await act(async () => {
            url = await result.current.pick('m1');
        });

        expect(url).toBeNull();
        expect(result.current.failed).toBe(true);
    });
});
