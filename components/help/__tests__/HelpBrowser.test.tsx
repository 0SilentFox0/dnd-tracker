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
import type { HelpArea, OnboardingAudience } from '@/lib/onboarding/types';
import { HELP_AREAS } from '@/lib/onboarding/types';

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

const HINTS = Object.fromEntries(
    HELP_AREAS.map((id) => [id, `hint ${id}`])
) as Record<HelpArea, string>;

function setup({
    role: initialRole = 'all',
    query: initialQuery = '',
    area,
    rows = ROWS,
}: {
    role?: OnboardingAudience;
    query?: string;
    area?: HelpArea;
    rows?: HelpRow[];
} = {}) {
    const params = new URLSearchParams({
        ...(area && { area }),
        ...(initialQuery && { q: initialQuery }),
    }).toString();

    window.history.replaceState(
        null,
        '',
        params ? `/help?${params}` : '/help'
    );

    const client = new QueryClient();

    const ui = () => (
        <QueryClientProvider client={client}>
            <HelpBrowser
                rows={rows}
                area={area}
                areaHints={HINTS}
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
        setup({ role: 'player', area: 'maps' });

        expect(links()).toEqual(['/help/player', '/help/all']);

        fireEvent.change(field(), { target: { value: 'torch' } });

        await screen.findByRole('list', { name: 'common.helpSearch.results' });

        expect(links()).not.toContain('/help/dm');
        expect(links()).toHaveLength(2);
    });

    it('starts from ?q=, writes it and takes a later navigation', async () => {
        const { rerender } = setup({ query: 'torch' });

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
        setup({ area: 'maps' });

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

    it('shows a card per area with the article count of the role', () => {
        setup({
            role: 'dm',
            rows: [
                ...ROWS,
                { ...ROWS[1], slug: 'hero', area: 'hero' } as HelpRow,
            ],
        });

        expect(links()).toEqual(['/help?area=maps']);
        expect(screen.getByRole('link').textContent).toContain(
            'common.helpSearch.articleCount {"count":2}'
        );
    });

    it('lists only the articles of the open area', () => {
        setup({
            area: 'hero',
            rows: [...ROWS, { ...ROWS[2], slug: 'sheet', area: 'hero' } as HelpRow],
        });

        expect(links()).toEqual(['/help/sheet']);
    });

    it('says that the area has no articles at all', () => {
        setup({ area: 'hero' });

        expect(screen.getByText('common.helpSearch.areaBlank')).toBeTruthy();
        expect(links()).toEqual([]);
    });

    it('says that the role has nothing in the open area', () => {
        setup({
            role: 'player',
            area: 'hero',
            rows: [{ ...ROWS[0], area: 'hero' }],
        });

        expect(screen.getByText('common.helpSearch.areaEmpty')).toBeTruthy();
        expect(links()).toEqual([]);
    });

    it('keeps ?area= while searching all areas and returns to it', async () => {
        setup({ area: 'hero' });

        fireEvent.change(field(), { target: { value: 'torch' } });

        expect(window.location.search).toBe('?area=hero&q=torch');

        await screen.findByRole('list', { name: 'common.helpSearch.results' });

        expect(links()).toHaveLength(3);

        fireEvent.change(field(), { target: { value: '' } });

        expect(window.location.search).toBe('?area=hero');
        expect(screen.getByText('common.helpSearch.areaBlank')).toBeTruthy();
    });
});
