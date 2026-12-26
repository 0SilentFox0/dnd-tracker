// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Unit } from '@/types/content/units';

const api = vi.hoisted(() => ({
    getUnits: vi.fn(),
    getUnitRows: vi.fn(),
    getUnitsCompact: vi.fn(),
    getUnitsKnowingSpell: vi.fn(),
    getUnit: vi.fn(),
    createUnit: vi.fn(),
    updateUnit: vi.fn(),
    deleteUnit: vi.fn(),
}));

vi.mock('@/lib/api/units', () => api);

import {
    unitKeys,
    useUnit,
    useUnits,
    useUnitsCompact,
    useUnitsKnowingSpell,
} from '@/lib/hooks/units';
import {
    useCreateUnit,
    useDeleteUnit,
    useUnitRows,
    useUpdateUnit,
} from '@/lib/hooks/units/useUnits';
import { unitCompact, unitKnowsSpell } from '@/lib/utils/units/view/compact';
import { unitListRow } from '@/lib/utils/units/view/list-row';

const unit = (over: Partial<Unit>) =>
    ({
        avatar: null,
        raceId: null,
        knownSpells: [],
        statblock: {},
        spellcasting: { spells: [] },
        ...over,
    }) as Unit;

const RAT = unit({ id: 'rat', name: 'Rat', level: 1, knownSpells: ['s1'] });

const WOLF = unit({ id: 'wolf', name: 'Wolf', level: 2, armorClass: 12 });

const DRAGON = unit({ id: 'dragon', name: 'Dragon', level: 9 });

const rows = [RAT, WOLF, DRAGON];

const saved = (over: Partial<Unit>) =>
    ({ ...WOLF, abilities: [{ id: 'a' }], abilityIssues: [], ...over }) as Unit;

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

function setup() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, wrapper };
}

async function open() {
    const { client, wrapper } = setup();

    const { result } = renderHook(
        () => ({
            list: useUnits('c'),
            rows: useUnitRows('c'),
            compact: useUnitsCompact('c'),
            s1: useUnitsKnowingSpell('c', 's1'),
            s2: useUnitsKnowingSpell('c', 's2'),
            detail: useUnit('c', 'wolf'),
            update: useUpdateUnit('c'),
            form: useUpdateUnit('c'),
            create: useCreateUnit('c'),
            remove: useDeleteUnit('c'),
        }),
        { wrapper }
    );

    await waitFor(() =>
        expect(
            [
                result.current.list,
                result.current.rows,
                result.current.compact,
                result.current.s1,
                result.current.s2,
                result.current.detail,
            ].every((q) => q.isSuccess)
        ).toBe(true)
    );

    const gets = [
        api.getUnits,
        api.getUnitRows,
        api.getUnitsCompact,
        api.getUnitsKnowingSpell,
        api.getUnit,
    ];

    gets.forEach((get) => get.mockClear());

    const requests = () =>
        gets.reduce((sum, get) => sum + get.mock.calls.length, 0);

    const names = (key: 'list' | 'rows' | 'compact' | 's1' | 's2') =>
        result.current[key].data?.map((u) => u.name);

    return { client, result, requests, names };
}

describe('a saved unit goes into the cache', () => {
    beforeEach(() => {
        api.getUnits.mockResolvedValue(rows);
        api.getUnitRows.mockResolvedValue(rows.map(unitListRow));
        api.getUnitsCompact.mockResolvedValue(rows.map(unitCompact));
        api.getUnitsKnowingSpell.mockImplementation(
            async (_: string, spellId: string) =>
                rows
                    .filter((u) => unitKnowsSpell(u, spellId))
                    .map(({ id, name, avatar }) => ({ id, name, avatar }))
        );
        api.getUnit.mockResolvedValue(WOLF);
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('update: every list and the record change without a request', async () => {
        const { result, requests, names } = await open();

        const answer = saved({ armorClass: 15, avatar: 'w.webp' });

        api.updateUnit.mockResolvedValue(answer);

        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );

        await waitFor(() => expect(result.current.detail.data).toEqual(answer));
        expect(names('list')).toEqual(['Rat', 'Wolf', 'Dragon']);
        expect(result.current.list.data?.[1]).toMatchObject({ armorClass: 15 });
        expect(result.current.rows.data?.[1]).toEqual(unitListRow(answer));
        expect(result.current.list.data?.[1]).not.toHaveProperty('abilities');
        expect(result.current.compact.data?.[1].avatar).toBe('w.webp');
        expect(names('s1')).toEqual(['Rat']);
        expect(requests()).toBe(0);
    });

    it('update: a new level or name moves the row to its server place', async () => {
        const { result, names } = await open();

        api.updateUnit.mockResolvedValue(saved({ level: 9, name: 'Alpha' }));

        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );

        await waitFor(() =>
            expect(names('list')).toEqual(['Rat', 'Alpha', 'Dragon'])
        );
        expect(names('compact')).toEqual(['Rat', 'Alpha', 'Dragon']);

        api.updateUnit.mockResolvedValue(saved({ level: 12, name: 'Alpha' }));
        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );
        await waitFor(() =>
            expect(names('list')).toEqual(['Rat', 'Dragon', 'Alpha'])
        );
    });

    it('update: only the "knows this spell" list that gains the unit is loaded again', async () => {
        const { result, requests } = await open();

        const answer = saved({
            spellcasting: { spells: [{ spellId: 's2' }] },
        });

        api.updateUnit.mockResolvedValue(answer);

        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );

        await waitFor(() => expect(requests()).toBe(1));
        expect(api.getUnitsKnowingSpell).toHaveBeenCalledWith('c', 's2');
    });

    it('update: a unit that forgot the spell leaves its list', async () => {
        const { result, requests, names } = await open();

        api.updateUnit.mockResolvedValue({ ...RAT, knownSpells: [] });

        await act(() =>
            result.current.update.mutateAsync({ unitId: 'rat', data: {} })
        );

        await waitFor(() => expect(names('s1')).toEqual([]));
        expect(requests()).toBe(0);
    });

    it('create: the new unit appears in its place', async () => {
        const { result, requests, names } = await open();

        api.createUnit.mockResolvedValue(
            unit({ id: 'owl', name: 'Owl', level: 2 })
        );

        await act(() => result.current.create.mutateAsync({}));

        await waitFor(() =>
            expect(names('list')).toEqual(['Rat', 'Owl', 'Wolf', 'Dragon'])
        );
        expect(names('compact')).toEqual(['Rat', 'Owl', 'Wolf', 'Dragon']);
        expect(requests()).toBe(0);
    });

    it('two saves answered in reverse order leave the newer row', async () => {
        const { client, result, names } = await open();

        const older = Promise.withResolvers<Unit>();

        api.updateUnit
            .mockReturnValueOnce(older.promise)
            .mockResolvedValueOnce(saved({ name: 'Newer' }));

        await act(async () => {
            result.current.update.mutate({ unitId: 'wolf', data: {} });
            result.current.form.mutate({ unitId: 'wolf', data: {} });
            await tick();
            older.resolve(saved({ name: 'Older' }));
        });

        await waitFor(() => expect(client.isMutating()).toBe(0));
        expect(names('list')).toEqual(['Rat', 'Newer', 'Dragon']);
        expect(names('compact')).toEqual(['Rat', 'Newer', 'Dragon']);
        expect(result.current.detail.data?.name).toBe('Newer');
    });

    it('a late answer of a save does not bring a deleted unit back', async () => {
        const { client, result, names } = await open();

        const late = Promise.withResolvers<Unit>();

        api.updateUnit.mockReturnValueOnce(late.promise);
        api.deleteUnit.mockImplementation(async () => {
            api.getUnits.mockResolvedValue([RAT, DRAGON]);
            api.getUnitsCompact.mockResolvedValue(
                [RAT, DRAGON].map(unitCompact)
            );
        });

        await act(async () => {
            result.current.update.mutate({ unitId: 'wolf', data: {} });
            result.current.remove.mutate('wolf');
            await tick();
            late.resolve(saved({}));
        });

        await waitFor(() => {
            expect(client.isMutating() + client.isFetching()).toBe(0);
            expect(names('list')).toEqual(['Rat', 'Dragon']);
        });
        expect(names('compact')).toEqual(['Rat', 'Dragon']);
    });

    it('the list keeps its age, so changes of other clients still arrive on time', async () => {
        const { client, result } = await open();

        const key = unitKeys.list('c');

        const age = client.getQueryState(key)?.dataUpdatedAt;

        await tick();
        api.updateUnit.mockResolvedValue(saved({ armorClass: 20 }));
        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );

        expect(client.getQueryState(key)?.dataUpdatedAt).toBe(age);
    });
});

describe('a list that cannot be trusted is loaded, not patched', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('a list invalidated by another write stays invalidated', async () => {
        const { client, wrapper } = setup();

        const key = unitKeys.list('c');

        client.setQueryData(key, rows);
        await client.invalidateQueries({ queryKey: key });

        const { result } = renderHook(() => useUpdateUnit('c'), { wrapper });

        api.updateUnit.mockResolvedValue(saved({}));
        await act(() =>
            result.current.mutateAsync({ unitId: 'wolf', data: {} })
        );

        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    });

    it('a list on its way when the unit was saved is asked for again', async () => {
        const { wrapper } = setup();

        const old = Promise.withResolvers<Unit[]>();

        api.getUnits.mockReset();
        api.getUnits.mockReturnValueOnce(old.promise);
        api.getUnits.mockResolvedValueOnce([saved({ name: 'Fresh' })]);

        const { result } = renderHook(
            () => ({ list: useUnits('c'), update: useUpdateUnit('c') }),
            { wrapper }
        );

        api.updateUnit.mockResolvedValue(saved({ name: 'Fresh' }));
        await act(() =>
            result.current.update.mutateAsync({ unitId: 'wolf', data: {} })
        );
        old.resolve([WOLF]);

        await waitFor(() =>
            expect(result.current.list.data?.[0].name).toBe('Fresh')
        );
        expect(api.getUnits).toHaveBeenCalledTimes(2);
    });

    it('nothing is created for a list nobody opened', async () => {
        const { client, wrapper } = setup();

        const { result } = renderHook(() => useUpdateUnit('c'), { wrapper });

        api.updateUnit.mockResolvedValue(saved({}));
        await act(() =>
            result.current.mutateAsync({ unitId: 'wolf', data: {} })
        );

        expect(client.getQueryData(unitKeys.list('c'))).toBeUndefined();
        expect(client.getQueryData(unitKeys.detail('c', 'wolf'))).toBeTruthy();
    });
});
