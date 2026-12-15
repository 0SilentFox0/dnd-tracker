// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useRacesList } from '../useRacesList';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ConfirmContext } from '@/lib/hooks/common/confirm-context';

const typed = (id: string, name: string, creatureType?: string) => ({
    id,
    name,
    passiveAbility: creatureType && { creatureType, description: '' },
});

const del = vi.hoisted(() => vi.fn());

vi.mock('../useRaces', () => ({
    useRaces: () => ({
        data: [
            typed('a', 'Elf', 'Fey'),
            typed('b', 'Gnome', 'Fey'),
            typed('c', 'Orc', 'Humanoid'),
            typed('d', 'Mutt'),
        ],
        isLoading: false,
    }),
    useCreateRace: () => ({ mutate: vi.fn(), reset: vi.fn() }),
    useDeleteRace: () => ({ mutateAsync: del }),
}));

describe('useRacesList', () => {
    it('groups by creature type with untyped races last and filters by rail', () => {
        const { result } = renderHook(() => useRacesList('c1'), {
            wrapper: ConfirmProvider,
        });

        expect(result.current.groups.map((g) => g.name)).toEqual([
            'Fey',
            'Humanoid',
            '\u0000ungrouped',
        ]);
        expect(result.current.stats).toEqual({ races: 4, traits: 0, types: 2 });

        act(() => result.current.rail.select('Fey'));
        expect(result.current.visible.map((r) => r.name)).toEqual([
            'Elf',
            'Gnome',
        ]);
    });

    it('marks a race as leaving on delete and restores it on error', async () => {
        const { result } = renderHook(() => useRacesList('c1'), {
            wrapper: ({ children }) => (
                <ConfirmContext.Provider value={(async () => true) as never}>
                    {children}
                </ConfirmContext.Provider>
            ),
        });

        del.mockRejectedValueOnce(new Error('boom'));
        del.mockImplementationOnce(() => new Promise(() => {}));

        await act(async () => {
            await result.current.actions.deleteRace('a');
        });
        expect(result.current.leavingIds.has('a')).toBe(false);

        await act(async () => {
            void result.current.actions.deleteRace('b');
        });
        expect(result.current.leavingIds.has('b')).toBe(true);
    });
});
