// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useFreshMapSaveBase } from '../useFreshMapSaveBase';

import { getBattleMap } from '@/lib/api/battle-maps';

vi.mock('@/lib/api/battle-maps', () => ({ getBattleMap: vi.fn() }));

describe('useFreshMapSaveBase', () => {
    it('refetches the map on every call so expectedVersion is never stale', async () => {
        const client = new QueryClient();

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );

        vi.mocked(getBattleMap)
            .mockResolvedValueOnce({ name: 'A', version: 2, map: { cols: 2 }, walls: ['0:0:e'], bars: [] } as never)
            .mockResolvedValueOnce({ name: 'A', version: 4, map: { cols: 2 }, walls: [], bars: [] } as never);

        const { result } = renderHook(() => useFreshMapSaveBase('c'), { wrapper });

        expect(await result.current('m')).toEqual({ name: 'A', map: { cols: 2 }, walls: ['0:0:e'], bars: [], expectedVersion: 2 });
        expect((await result.current('m', 'Renamed')).expectedVersion).toBe(4);
        expect(getBattleMap).toHaveBeenCalledTimes(2);
    });
});
