// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { useCareersList } from '@/systems/wfrp/hooks/careers/useCareersList';

const career = (id: string, name: string, cls: string | null) => ({
    id,
    name,
    icon: null,
    class: cls,
    tiers: [{ name: `${name} I` }, { name: `${name} II` }],
});

vi.mock('@/systems/wfrp/hooks/careers/useCareers', () => ({
    useCareers: () => ({
        isLoading: false,
        data: [
            career('1', 'Soldier', 'Warriors'),
            career('2', 'Knight', 'Warriors'),
            career('3', 'Thief', 'Rogues'),
            career('4', 'Drifter', null),
        ],
    }),
    useDeleteCareer: () => ({ mutateAsync: vi.fn() }),
}));

const render = () =>
    renderHook(() => useCareersList('c1'), { wrapper: ConfirmProvider });

describe('useCareersList', () => {
    it('groups by class with classless careers last and filters by rail', () => {
        const { result } = render();

        expect(result.current.groups.map((g) => g.name)).toEqual([
            'Rogues',
            'Warriors',
            '\u0000ungrouped',
        ]);
        expect(result.current.stats).toEqual({
            careers: 4,
            tiers: 8,
            classes: 2,
        });

        act(() => result.current.rail.select('Warriors'));
        expect(result.current.visible.map((c) => c.name)).toEqual([
            'Soldier',
            'Knight',
        ]);
    });
});
