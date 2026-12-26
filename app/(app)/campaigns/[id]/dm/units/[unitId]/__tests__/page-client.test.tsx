// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnitPageClient } from '../page-client';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { unitKeys } from '@/lib/hooks/units/keys';
import type { Unit } from '@/types/content/units';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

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
    cr: 17,
    legendaryActions: 3,
    legendaryResistances: 3,
    saveProficiencies: ['dexterity'],
    statblock: { creatureType: 'dragon', size: 'huge', languages: 'Common' },
} as Unit;

function renderPage(u: Unit, system = { key: 'dnd5e' }) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(unitKeys.detail('c1', 'u1'), u);

    return render(
        <QueryClientProvider client={client}>
            <UnitPageClient campaignId="c1" unitId="u1" system={system} />
        </QueryClientProvider>
    );
}

describe('UnitPageClient', () => {
    it('renders the name, facts, legendary panel and the edit link', async () => {
        renderPage(unit);

        expect(screen.getAllByText('Ancient Dragon').length).toBeGreaterThan(0);
        expect(
            await screen.findByText('units.view.legendary.title')
        ).toBeTruthy();
        expect(screen.getByText('units.view.facts.saves')).toBeTruthy();

        const edit = screen
            .getAllByRole('link')
            .find(a => a.getAttribute('href')?.endsWith('/units/u1/edit'));

        expect(edit).toBeTruthy();
    });

    it('leaves the legendary panel out in a system without it', async () => {
        renderPage(unit, { key: 'wfrp' });

        await act(async () => {
            await import('@/systems/d20/ui/units/LegendaryPanel');
        });

        expect(screen.getAllByText('Ancient Dragon').length).toBeGreaterThan(0);
        expect(screen.queryByText('units.view.legendary.title')).toBeNull();
    });

    it('hides empty groups for an imported unit without statblock data', () => {
        renderPage({
            ...unit,
            statblock: undefined,
            saveProficiencies: undefined,
            legendaryActions: 0,
            legendaryResistances: 0,
            cr: null,
        });

        expect(screen.queryByText('units.view.facts.saves')).toBeNull();
        expect(screen.queryByText('units.view.legendary.title')).toBeNull();
        expect(screen.queryByText('units.view.facts.challenge')).toBeNull();
    });
});
