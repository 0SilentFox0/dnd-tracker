// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellPageClient } from '../page-client';

import '@/lib/test/install-systems';
import { ApiError } from '@/lib/api/client';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { spellKeys } from '@/lib/hooks/spells/keys';
import type { SpellProfileResponse } from '@/types/content/spell-profile';
import type { Spell } from '@/types/content/spells';

const api = vi.hoisted(() => ({
    getSpellProfile: vi.fn(),
    saveSpellProfile: vi.fn(),
}));

vi.mock('@/lib/api/spell-profile', () => api);
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useParams: () => ({ id: 'c1' }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const spell = {
    id: 's1',
    name: 'Fireball',
    level: 3,
    description: 'Boom.',
    groupId: null,
    icon: null,
    dice: 8,
    cost: 'action',
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
    spellEffects: [],
    raceModifiers: [],
    spellGroup: null,
    lists: [],
} as unknown as Spell;

const doc = { type: 'doc' as const, content: [] };

const response = (canEdit: boolean): SpellProfileResponse => ({
    canEdit,
    profile: {
        spellId: 's1',
        lore: doc,
        facts: { tags: [], fields: [], text: doc },
        gallery: [],
        version: 1,
    },
});

function renderPage(profile?: SpellProfileResponse) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(spellKeys.detail('c1', 's1'), spell);

    if (profile) client.setQueryData(spellKeys.profile('c1', 's1'), profile);

    return render(
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={async () => false}>
                <SpellPageClient campaignId="c1" spellId="s1" />
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );
}

describe('SpellPageClient profile', () => {
    it('keeps the spell card when the profile request fails', async () => {
        api.getSpellProfile.mockRejectedValue(new Error('boom'));

        renderPage();

        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(screen.getAllByText('Fireball').length).toBeGreaterThan(0);
    });

    it('has no edit toggles for a read-only viewer', () => {
        renderPage(response(false));

        expect(screen.getByText('spellEditor.profile.emptyLore')).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'spellEditor.profile.edit' })
        ).toBeNull();
    });

    it('offers a reload on a save conflict', async () => {
        api.saveSpellProfile.mockRejectedValue(
            new ApiError('conflict', 409, '/x')
        );

        renderPage(response(true));

        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'spellEditor.profile.edit',
            })[1]
        );
        fireEvent.change(screen.getByLabelText('richPage.fields.tags'), {
            target: { value: 'fire' },
        });

        expect(
            await screen.findByRole(
                'button',
                { name: 'richPage.draft.reload' },
                { timeout: 4000 }
            )
        ).toBeTruthy();
        await waitFor(() => expect(api.saveSpellProfile).toHaveBeenCalled());
    });
});
