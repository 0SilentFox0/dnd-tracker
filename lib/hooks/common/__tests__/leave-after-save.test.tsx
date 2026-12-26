// @vitest-environment happy-dom
import type { FormEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { useProfileDraft } from '@/lib/hooks/common/save/useProfileDraft';
import { useRaceForm } from '@/lib/hooks/races/form/useRaceForm';
import { useUnitEditForm } from '@/lib/hooks/units/form/useUnitEditForm';
import { useSpeciesProfileDraft } from '@/systems/wfrpcreation/hooks/useSpeciesProfileDraft';
import type { Race } from '@/types/content/races';

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

const written = vi.hoisted(() => async () => ({ saved: true }));

const unit = vi.hoisted(() => ({ id: 'u', name: 'Wolf' }));

vi.mock('next/navigation', () => ({ useRouter: () => nav }));
vi.mock('@/lib/hooks/races/useRaces', () => ({
    useUpdateRace: () => ({ mutateAsync: written, reset: vi.fn() }),
}));
vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({ data: [] }),
    useSaveRaceProfile: () => ({ mutateAsync: written }),
}));
vi.mock('@/lib/hooks/units/useUnits', () => ({
    useUnit: () => ({ data: unit }),
    useUpdateUnit: () => ({ mutateAsync: written }),
    useDeleteUnit: () => ({ mutateAsync: written }),
}));
vi.mock('@/lib/hooks/units/form/useUnitFormFields', async () => {
    const { useState } = await import('react');

    return {
        useUnitFormFields: () => {
            const [dirty, setDirty] = useState(false);

            return {
                form: {
                    data: {},
                    dirty,
                    set: () => {},
                    change: () => setDirty(true),
                    rebase: () => {},
                },
                abilities: { valid: true },
            };
        },
    };
});
vi.mock('@/lib/utils/units/unit-form', () => ({
    buildUnitFormData: () => ({}),
    buildUnitUpdatePayload: () => ({}),
    emptyUnitFormDefaults: () => ({}),
}));

const confirm = vi.fn();

const client = new QueryClient();

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
        <ConfirmContext.Provider value={confirm}>
            {children}
        </ConfirmContext.Provider>
    </QueryClientProvider>
);

const submitEvent = { preventDefault: () => {} } as FormEvent;

const flush = () => act(async () => void (await Promise.resolve()));

const race = { id: 'r', name: 'Human' } as Race;

const response = {
    canEdit: true,
    profile: {
        version: 1,
        lore: { type: 'doc' as const },
        facts: {},
        gallery: [],
    },
};

const api = {
    key: ['unit-profile'],
    read: async () => response,
    write: async (): Promise<typeof response> => {
        throw new Error('refused');
    },
};

interface Both {
    page: { actions: { submit(e: FormEvent): Promise<void> } };
    second: { edit(patch: never): void };
}

const PAIRS: { name: string; useBoth: () => Both; href: string }[] = [
    {
        name: 'the race page and its species profile',
        useBoth: () => ({
            page: useRaceForm('c', race),
            second: useSpeciesProfileDraft('c', 'r') as Both['second'],
        }),
        href: '/campaigns/c/dm/races',
    },
    {
        name: 'the unit page and its lore profile',
        useBoth: () => ({
            page: useUnitEditForm('c', 'u'),
            second: useProfileDraft({
                response: response as never,
                api: api as never,
            }) as Both['second'],
        }),
        href: '/campaigns/c/dm/units/u',
    },
];

beforeEach(() => {
    confirm.mockReset();
    nav.push.mockReset();
});

afterEach(cleanup);

describe.each(PAIRS)('the save of $name', ({ useBoth, href }) => {
    const both = async (dirtySecond: boolean) => {
        const view = renderHook(useBoth, { wrapper });

        if (dirtySecond) {
            const second = () => view.result.current.second;

            act(() => second().edit({ move: 5 } as never));

            // a rich profile asks only once its autosave was refused: a waiting one is sent on leaving
            const { actions } = second() as { actions?: { flush(): unknown } };

            await act(async () => void (await actions?.flush()));
        }

        await act(() => view.result.current.page.actions.submit(submitEvent));
        await flush();

        return view;
    };

    it('asks before the other draft is dropped, and leaves on yes', async () => {
        confirm.mockResolvedValue(true);
        await both(true);

        expect(confirm).toHaveBeenCalledOnce();
        expect(nav.push).toHaveBeenCalledWith(href);
    });

    it('stays on no', async () => {
        confirm.mockResolvedValue(false);
        await both(true);

        expect(confirm).toHaveBeenCalledOnce();
        expect(nav.push).not.toHaveBeenCalled();
    });

    it('leaves without a question when there is no other draft', async () => {
        await both(false);

        expect(confirm).not.toHaveBeenCalled();
        expect(nav.push).toHaveBeenCalledWith(href);
    });
});
