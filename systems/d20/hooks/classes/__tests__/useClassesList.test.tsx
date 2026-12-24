// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useClassesList } from '@/systems/d20/hooks/classes/useClassesList';

vi.mock('@/systems/d20/hooks/classes', () => ({
    useClasses: () => ({
        data: [
            {
                id: 'w',
                name: 'Чарівник',
                caster: 'full',
                subclasses: [],
                features: [],
            },
            {
                id: 'b',
                name: 'Варвар',
                caster: 'none',
                subclasses: [],
                features: [],
            },
            {
                id: 'a',
                name: 'Бард',
                caster: 'full',
                subclasses: [],
                features: [],
            },
            {
                id: 'f',
                name: 'Воїн',
                caster: 'none',
                subclasses: [],
                features: [],
            },
        ],
        isLoading: false,
    }),
    useCreateClass: () => ({ mutate: vi.fn() }),
    useDeleteClass: () => ({ mutate: vi.fn() }),
}));
vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useLocale: () => 'uk',
    useTranslations: () => (key: string) => key,
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useLibraryList: ({ query }: { query: { data: unknown[] } }) => ({
        items: query.data,
        isLoading: false,
        createDialog: { open: false, setOpen: vi.fn() },
        create: vi.fn(),
        remove: vi.fn(),
    }),
}));

describe('useClassesList', () => {
    it('sorts classes alphabetically by displayed name in the locale', () => {
        const { result } = renderHook(() => useClassesList('c1'));

        expect(result.current.classes.map((c) => c.name)).toEqual([
            'Бард',
            'Варвар',
            'Воїн',
            'Чарівник',
        ]);
    });

    it('groups by caster type in the canonical order and filters by rail', () => {
        const { result } = renderHook(() => useClassesList('c1'));

        expect(result.current.groups.map((g) => g.name)).toEqual([
            'none',
            'full',
        ]);
        expect(result.current.stats.classes).toBe(4);

        act(() => result.current.rail.select('full'));
        expect(result.current.visible.map((c) => c.name)).toEqual([
            'Бард',
            'Чарівник',
        ]);
    });
});
