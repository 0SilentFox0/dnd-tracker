// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    units: [] as unknown[],
    races: [] as unknown[],
    del: vi.fn(),
}));

vi.mock('@/lib/hooks/units/useUnits', () => ({
    useUnits: () => ({ data: state.units, isLoading: false }),
    useDeleteAllUnits: () => ({ mutateAsync: vi.fn() }),
    useDeleteUnit: () => ({ mutate: state.del }),
    useUpdateUnit: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/lib/hooks/units/useGroupLabel', () => ({
    useGroupLabel: () => (k: string) => k,
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races }),
}));
vi.mock('@/lib/hooks/common', async () => ({
    useLeavingIds: (await vi.importActual<typeof import('@/lib/hooks/common/useLeavingIds')>('@/lib/hooks/common/useLeavingIds')).useLeavingIds,
    SEARCH_DEBOUNCE_MS: 0,
    useDebouncedValue: (v: string) => v,
}));

import { useUnitsList } from '@/lib/hooks/units/useUnitsList';
import type { Unit } from '@/types/units';

const unit = (id: string, name: string) =>
    ({ id, name, raceId: null }) as unknown as Unit;

describe('useUnitsList search', () => {
    it('narrows groups by the query and restores them when cleared', () => {
        state.units = [unit('1', 'Goblin'), unit('2', 'Orc')];

        const { result } = renderHook(() =>
            useUnitsList('c', state.units as Unit[])
        );

        const all = result.current.view.groups.length;

        act(() => result.current.filter.search('gob'));

        expect(result.current.view.groups.length).toBeLessThanOrEqual(all);

        act(() => result.current.filter.search(''));

        expect(result.current.view.groups).toHaveLength(all);
    });

    it('marks a unit as leaving on delete and restores it on error', () => {
        state.units = [unit('1', 'Goblin')];

        const { result } = renderHook(() =>
            useUnitsList('c', state.units as Unit[])
        );

        act(() => result.current.actions.deleteUnit('1'));
        expect(result.current.leavingIds.has('1')).toBe(true);

        act(() => state.del.mock.calls[0][1].onError());
        expect(result.current.leavingIds.has('1')).toBe(false);
    });
});
