// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellPageClient } from '../page-client';

import '@/lib/test/install-systems';
import { spellKeys } from '@/lib/hooks/spells/keys';
import type { Spell } from '@/types/content/spells';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useParams: () => ({ id: 'c1' }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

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

function renderPage(client: QueryClient) {
    return render(
        <QueryClientProvider client={client}>
            <SpellPageClient campaignId="c1" spellId="s1" />
        </QueryClientProvider>
    );
}

describe('SpellPageClient', () => {
    it('renders the name and the edit link from a seeded cache', () => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false, staleTime: Infinity } },
        });

        client.setQueryData(spellKeys.detail('c1', 's1'), spell);

        renderPage(client);

        expect(screen.getAllByText('Fireball').length).toBeGreaterThan(0);

        const edit = screen
            .getAllByRole('link')
            .find((a) => a.getAttribute('href')?.endsWith('/spells/s1/edit'));

        expect(edit).toBeTruthy();
    });

    it('shows an error state on a failed spell query without crashing', async () => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({ error: 'not found' }), { status: 404 })
        );

        renderPage(client);

        expect(await screen.findByRole('button')).toBeTruthy();
    });
});
