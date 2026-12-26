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

import { UnitPageClient } from '../page-client';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { ApiError } from '@/lib/api/client';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { unitKeys } from '@/lib/hooks/units/keys';
import type { UnitProfileResponse } from '@/types/content/unit-profile';
import type { Unit } from '@/types/content/units';

const api = vi.hoisted(() => ({
    getUnitProfile: vi.fn(),
    saveUnitProfile: vi.fn(),
}));

vi.mock('@/lib/api/unit-profile', () => api);
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const unit = {
    id: 'u1',
    campaignId: 'c1',
    name: 'Ancient Dragon',
    raceId: null,
    level: 10,
    strength: 24,
    dexterity: 10,
    constitution: 22,
    intelligence: 14,
    wisdom: 12,
    charisma: 18,
    armorClass: 19,
    initiative: 0,
    speed: 40,
    gridSize: 4,
    maxHp: 250,
    proficiencyBonus: 5,
    minTargets: 1,
    maxTargets: 1,
    attacks: [],
    immunities: [],
    knownSpells: [],
    avatar: null,
    cr: null,
} as Unit;

const doc = { type: 'doc' as const, content: [] };

const response: UnitProfileResponse = {
    canEdit: true,
    profile: {
        unitId: 'u1',
        lore: doc,
        facts: { tags: [], fields: [], text: doc },
        gallery: [],
        version: 1,
    },
};

function renderPage(profile?: UnitProfileResponse) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(unitKeys.detail('c1', 'u1'), unit);

    if (profile) client.setQueryData(unitKeys.profile('c1', 'u1'), profile);

    return render(
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={async () => false}>
                <UnitPageClient
                    campaignId="c1"
                    unitId="u1"
                    system={{ key: 'dnd5e' }}
                />
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );
}

describe('UnitPageClient profile', () => {
    it('keeps the combat panels when the profile request fails', async () => {
        api.getUnitProfile.mockRejectedValue(new Error('boom'));

        renderPage();

        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(screen.getAllByText('Ancient Dragon').length).toBeGreaterThan(0);
        expect(screen.getByText('units.view.stats.hp')).toBeTruthy();
    });

    it('offers a reload on a save conflict', async () => {
        api.saveUnitProfile.mockRejectedValue(
            new ApiError('conflict', 409, '/x')
        );

        renderPage(response);

        fireEvent.click(
            screen.getAllByRole('button', { name: 'units.view.profile.edit' })[1]
        );
        fireEvent.change(screen.getByLabelText('richPage.fields.tags'), {
            target: { value: 'undead' },
        });

        expect(
            await screen.findByRole(
                'button',
                { name: 'richPage.draft.reload' },
                { timeout: 4000 }
            )
        ).toBeTruthy();
        await waitFor(() => expect(api.saveUnitProfile).toHaveBeenCalled());
    });
});
