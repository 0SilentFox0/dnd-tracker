// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ getUnits: vi.fn(), getUnitsCompact: vi.fn() }));

vi.mock('@/lib/api/units', () => api);
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ id: 'r1', name: 'Elves' }] }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));

import { useUnitPicker } from '@/lib/hooks/units/useUnitPicker';

const ROWS = [
    { id: 'a', name: 'Archer', avatar: 'a.webp', level: 1, raceId: 'r1' },
    { id: 'b', name: 'Druid', avatar: null, level: 4, raceId: 'r1' },
    {
        id: 'w',
        name: 'Wolf',
        avatar: null,
        level: 2,
        raceId: null,
        statblock: { creatureType: 'beast' },
    },
];

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

describe('useUnitPicker', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('groups the compact list by race and creature type', async () => {
        api.getUnitsCompact.mockResolvedValue(ROWS);

        const { result } = renderHook(() => useUnitPicker('c', true), {
            wrapper,
        });

        await waitFor(() => expect(result.current.raceOptions).toHaveLength(2));
        expect(result.current.raceOptions.map((o) => o.count)).toEqual([2, 1]);

        act(() => result.current.selectRace(result.current.raceOptions[0].key));
        expect(
            result.current.tiers.map((tier) => [
                tier.level,
                tier.units.map((unit) => unit.avatar),
            ])
        ).toEqual([
            [1, ['a.webp']],
            [4, [null]],
        ]);
        expect(api.getUnits).not.toHaveBeenCalled();
    });

    it('a closed picker loads nothing', () => {
        renderHook(() => useUnitPicker('c', false), { wrapper });

        expect(api.getUnitsCompact).not.toHaveBeenCalled();
    });
});
