// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocationPagePanel } from '../LocationPagePanel';

import { getLocationPage } from '@/lib/api/world';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import type { WorldMarker } from '@/types/campaign/world';
import type {
    LocationCollected,
    LocationPageResponse,
} from '@/types/campaign/world-location';

vi.mock('@/lib/api/world', () => ({
    getLocationPage: vi.fn(),
    saveLocationPage: vi.fn(),
    uploadLocationImage: vi.fn(),
    discardWorldMapUpload: vi.fn(),
}));
vi.mock('@/components/rich-page/RichPageEditor', () => ({
    RichPageEditor: () => <div data-testid="editor" />,
}));
vi.mock('next/navigation', () => ({
    usePathname: () => '/campaigns/c1/world',
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/ui/select-field', () =>
    import('@/components/ui/__tests__/select-field-mock')
);

const doc = (text?: string) => ({
    type: 'doc' as const,
    content: text
        ? [
              {
                  type: 'paragraph' as const,
                  content: [{ type: 'text' as const, text }],
              },
          ]
        : [],
});

const emptyCollected: LocationCollected = {
    childMap: null,
    markers: [],
    quests: [],
};

const response = (
    canEdit: boolean,
    over: { kind?: string | null; tags?: string[]; collected?: LocationCollected } = {}
) =>
    ({
        canEdit,
        collected: over.collected ?? emptyCollected,
        page: {
            markerId: 'k1',
            bannerUrl: null,
            gallery: [],
            kind: over.kind ?? null,
            lore: doc('Lore text'),
            facts: { tags: over.tags ?? [], fields: [], text: doc() },
            inside: doc(),
            version: 1,
        },
    }) as LocationPageResponse;

const marker = { id: 'k1', name: 'Town', icon: 'city' } as WorldMarker;

const open = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmContext.Provider value={async () => false}>
                <LocationPagePanel
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                />
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

const tabNames = () =>
    screen.queryAllByRole('tab').map((b) => b.textContent ?? '');

beforeEach(() => {
    vi.mocked(getLocationPage).mockResolvedValue(response(false));
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('location page tabs', () => {
    it('gives the DM all three tabs', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(response(true));
        open();

        await screen.findByTestId('editor');

        expect(tabNames()).toEqual(
            expect.arrayContaining([
                'worldLocation.tabs.lore',
                'worldLocation.tabs.facts',
                'worldLocation.tabs.inside',
            ])
        );
    });

    it('hides empty facts and inside from a player', async () => {
        open();

        await screen.findByText('Lore text');

        expect(screen.queryByText('worldLocation.tabs.facts')).toBeNull();
        expect(screen.queryByText('worldLocation.tabs.inside')).toBeNull();
    });

    it('shows facts read-only to a player without edit controls', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(
            response(false, { tags: ['Walls'] })
        );
        open();

        fireEvent.click(await screen.findByText('worldLocation.tabs.facts'));

        expect(await screen.findByText('Walls')).toBeTruthy();
        expect(screen.queryByTestId('editor')).toBeNull();
        expect(screen.queryByRole('textbox')).toBeNull();
    });

    it('applies the chosen template as empty fields', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(
            response(true, { kind: 'city' })
        );
        open();

        fireEvent.click(await screen.findByText('worldLocation.tabs.facts'));
        fireEvent.click(
            await screen.findByText('worldLocation.facts.template.apply')
        );

        const keys = screen.getAllByLabelText('richPage.fields.fieldKey');

        expect(keys.map((k) => (k as HTMLInputElement).value)).toContain(
            'worldLocation.templates.city.fields.population'
        );
    });

    it('opens an inside marker page in the same panel and goes back', async () => {
        vi.mocked(getLocationPage).mockImplementation(async (_c, id) =>
            id === 'k1'
                ? response(false, {
                      collected: {
                          ...emptyCollected,
                          markers: [
                              { id: 'k2', name: 'Tavern', icon: null, kind: 'point' },
                          ],
                      },
                  })
                : response(false)
        );
        open();

        fireEvent.click(await screen.findByText('worldLocation.tabs.inside'));
        fireEvent.click(await screen.findByText('Tavern'));

        await waitFor(() =>
            expect(getLocationPage).toHaveBeenCalledWith('c1', 'k2')
        );

        fireEvent.click(await screen.findByText('worldLocation.inside.back'));

        await waitFor(() =>
            expect(screen.queryByText('worldLocation.inside.back')).toBeNull()
        );
        expect(
            await screen.findByText('worldLocation.tabs.inside')
        ).toBeTruthy();
    });

    it('renders an accessible tab ribbon with roving keyboard selection', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(response(true));
        open();

        await screen.findByTestId('editor');

        const tabs = screen.getAllByRole('tab');

        expect(screen.getByRole('tablist')).toBeTruthy();
        expect(tabs[0].getAttribute('aria-selected')).toBe('true');
        expect(tabs[0].getAttribute('tabindex')).toBe('0');
        expect(tabs[1].getAttribute('tabindex')).toBe('-1');

        fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });

        const after = screen.getAllByRole('tab');

        expect(after[1].getAttribute('aria-selected')).toBe('true');
        expect(
            screen.getByRole('tabpanel').getAttribute('aria-labelledby')
        ).toBe(after[1].id);
    });

    it('shows the name once in the title row and a kind chip on the banner', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(
            response(false, { kind: 'city' })
        );
        open();

        expect(
            await screen.findByText('worldLocation.templates.city.name')
        ).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Town' })).toBeTruthy();
        expect(screen.getAllByText('Town')).toHaveLength(1);
    });
});
