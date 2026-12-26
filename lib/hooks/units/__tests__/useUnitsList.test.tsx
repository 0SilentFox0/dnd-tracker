// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const state = vi.hoisted(() => ({
    units: [] as unknown[],
    races: [] as unknown[],
    del: vi.fn(),
    system: undefined as { key: string } | undefined,
}));

vi.mock('@/lib/hooks/units/useUnits', () => ({
    useUnitRows: () => ({ data: state.units, isLoading: false }),
    useDeleteAllUnits: () => ({ mutateAsync: vi.fn() }),
    useDeleteUnit: () => ({ mutateAsync: state.del }),
    useUpdateUnit: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/lib/hooks/units/useGroupLabel', () => ({
    useGroupLabel: () => (k: string) => k,
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useCampaignSystemSelection: () => state.system,
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races }),
}));
vi.mock('@/lib/hooks/common', async () => ({
    useLeavingIds: (
        await vi.importActual<
            typeof import('@/lib/hooks/common/motion/useLeavingIds')
        >('@/lib/hooks/common/motion/useLeavingIds')
    ).useLeavingIds,
    SEARCH_DEBOUNCE_MS: 0,
    useDebouncedValue: (v: string) => v,
}));

import { useUnitsList } from '@/lib/hooks/units/useUnitsList';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { Unit } from '@/types/content/units';

const unit = (id: string, name: string) =>
    ({ id, name, raceId: null }) as unknown as Unit;

it('hands the rule system of the campaign to the cards', () => {
    state.system = { key: DEFAULT_RULES.system.key };

    const { result } = renderHook(() => useUnitsList('c', []));

    expect(result.current.system).toBe(ruleSystemOf(DEFAULT_RULES));

    state.system = undefined;
});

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

    it('keeps each unit leaving until its own delete settles', async () => {
        state.units = [unit('1', 'Goblin'), unit('2', 'Orc')];
        state.del.mockReset();

        let fail!: (e: Error) => void;

        state.del
            .mockImplementationOnce(
                () => new Promise((_, reject) => (fail = reject))
            )
            .mockImplementationOnce(() => new Promise(() => {}));

        const { result } = renderHook(() =>
            useUnitsList('c', state.units as Unit[])
        );

        act(() => {
            result.current.actions.deleteUnit('1');
            result.current.actions.deleteUnit('2');
        });
        expect(result.current.leavingIds.has('1')).toBe(true);
        expect(result.current.leavingIds.has('2')).toBe(true);

        await act(async () => fail(new Error('boom')));
        expect(result.current.leavingIds.has('1')).toBe(false);
        expect(result.current.leavingIds.has('2')).toBe(true);
    });
});
