// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';

const unit = {
    id: 'u1',
    name: 'Гоблін',
    raceId: null,
    maxHp: 7,
    attacks: [],
    knownSpells: [],
};

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api/units', () => ({
    getUnit: vi.fn(async () => unit),
    updateUnit: vi.fn(),
    deleteUnit: vi.fn(),
}));
vi.mock('@/lib/api/spells', () => ({
    getSpellRefs: vi.fn(async () => [{ id: 's1', name: 'Іскра' }]),
}));
vi.mock('@/lib/api/races', () => ({
    getRaces: vi.fn(async () => [{ id: 'r1', name: 'Орки' }]),
}));

import { useUnitEditForm } from '@/lib/hooks/units/form';

const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
});

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
        <ConfirmProvider>{children}</ConfirmProvider>
    </QueryClientProvider>
);

afterEach(cleanup);

describe('useUnitEditForm', () => {
    it('returns view and list hrefs', () => {
        const { result } = renderHook(() => useUnitEditForm('c1', 'u1'), {
            wrapper,
        });

        expect(result.current.hrefs).toEqual({
            view: '/campaigns/c1/dm/units/u1',
            list: '/campaigns/c1/dm/units',
        });
    });

    it('loads the unit and spells, and keeps edits when the snapshot refetches', async () => {
        const { result } = renderHook(() => useUnitEditForm('c1', 'u1'), {
            wrapper,
        });

        await waitFor(() =>
            expect(result.current.form.data.name).toBe('Гоблін')
        );
        await waitFor(() =>
            expect(result.current.options.spells).toHaveLength(1)
        );

        act(() => result.current.form.change({ name: 'Орк' }));
        act(() =>
            client.setQueryData(['unit', 'c1', 'u1'], { ...unit, maxHp: 99 })
        );
        await waitFor(() => expect(result.current.query.data?.maxHp).toBe(99));

        expect(result.current.form.data.name).toBe('Орк');
        expect(result.current.form.data.maxHp).toBe(7);
    });

    it('поки форму не чіпали, підтягує свіжий знімок після refetch', async () => {
        const { result } = renderHook(() => useUnitEditForm('c1', 'u2'), {
            wrapper,
        });

        await waitFor(() =>
            expect(result.current.form.data.name).toBe('Гоблін')
        );

        act(() =>
            client.setQueryData(['unit', 'c1', 'u2'], {
                ...unit,
                id: 'u2',
                raceId: 'r1',
                maxHp: 42,
            })
        );

        await waitFor(() => expect(result.current.form.data.raceId).toBe('r1'));
        expect(result.current.form.data.maxHp).toBe(42);
        await waitFor(() =>
            expect(result.current.options.race?.name).toBe('Орки')
        );
    });
});
