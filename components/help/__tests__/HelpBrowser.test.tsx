// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
    usePathname: () => '/help',
    useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('@/lib/onboarding/help', () => ({
    HELP_ARTICLES: ['dm', 'player', 'all'].map((audience) => ({
        slug: audience,
        area: 'maps',
        audience,
        sections: [],
    })),
}));

vi.mock('@/lib/api/help', () => ({
    helpApi: {
        texts: async () => ({
            default: Object.fromEntries(
                ['dm', 'player', 'all'].map((slug) => [
                    slug,
                    { title: `Torch ${slug}`, summary: 'Light', keywords: '' },
                ])
            ),
        }),
    },
}));

// preloaded, so that the lazy matches do not race the query timeout
import '@/components/help/HelpMatches';
import type { HelpRow } from '@/components/help/HelpAreaList';
import { HelpBrowser } from '@/components/help/HelpBrowser';
import type { OnboardingAudience } from '@/lib/onboarding/types';

const ROWS: HelpRow[] = (['dm', 'player', 'all'] as const).map((audience) => ({
    slug: audience,
    area: 'maps',
    audience,
    title: `Torch ${audience}`,
    summary: 'Light',
}));

afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/help');
});

function setup(initialRole: OnboardingAudience = 'all', initialQuery = '') {
    window.history.replaceState(
        null,
        '',
        initialQuery ? `/help?q=${initialQuery}` : '/help'
    );

    const client = new QueryClient();

    const ui = () => (
        <QueryClientProvider client={client}>
            <HelpBrowser
                rows={ROWS}
                initialQuery={initialQuery}
                initialRole={initialRole}
            />
        </QueryClientProvider>
    );

    const view = render(ui());

    return { rerender: () => view.rerender(ui()) };
}

const links = () =>
    screen.queryAllByRole('link').map((a) => a.getAttribute('href'));

const field = () => screen.getByRole<HTMLInputElement>('searchbox');

describe('HelpBrowser', () => {
    it('hides the other role and keeps the articles for all', async () => {
        setup('player');

        expect(links()).toEqual(['/help/player', '/help/all']);

        fireEvent.change(field(), { target: { value: 'torch' } });

        await screen.findByRole('list', { name: 'common.helpSearch.results' });

        expect(links()).not.toContain('/help/dm');
        expect(links()).toHaveLength(2);
    });

    it('starts from ?q=, writes it and takes a later navigation', async () => {
        const { rerender } = setup('all', 'torch');

        expect(field().value).toBe('torch');
        expect(
            await screen.findByRole('list', {
                name: 'common.helpSearch.results',
            })
        ).toBeTruthy();

        fireEvent.change(field(), { target: { value: 'dm' } });

        expect(window.location.search).toBe('?q=dm');
        expect(field().value).toBe('dm');

        window.history.replaceState(null, '', '/help?q=player');
        rerender();

        expect(field().value).toBe('player');
    });

    it('marks the role of an article that is not for all', async () => {
        setup();

        const names = () =>
            screen.getAllByRole('link').map((a) => a.textContent);

        const role = (key: string) => `common.helpSearch.roles.${key}`;

        expect(names()[0]).toContain(role('dm'));
        expect(names()[1]).toContain(role('player'));
        expect(names()[2]).not.toContain('common.helpSearch.roles');

        fireEvent.change(field(), { target: { value: 'torch dm' } });

        await screen.findByRole('list', { name: 'common.helpSearch.results' });

        expect(names()).toEqual([
            expect.stringContaining(`common.helpSearch.areas.maps · ${role('dm')}`),
        ]);
    });
});
