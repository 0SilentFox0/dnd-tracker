// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useRacesList } from '../useRacesList';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';

const typed = (id: string, name: string, creatureType?: string) => ({
    id,
    name,
    passiveAbility: creatureType && { creatureType, description: '' },
});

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
    useDeleteRace: () => ({ mutate: vi.fn() }),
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
});
