/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    catalog: {} as Record<string, unknown>,
    setQuery: vi.fn(),
}));

vi.mock('@/lib/hooks/artifacts', () => ({
    useArtifactsCatalog: () => h.catalog,
}));
vi.mock('@/components/systems', () => ({ systemUiOf: () => ({}) }));
vi.mock('@/components/artifacts/ArtifactRow', () => ({
    ArtifactRow: ({ artifact }: { artifact: { name: string } }) => (
        <div>{artifact.name}</div>
    ),
}));
vi.mock('@/components/artifacts/DeleteAllArtifactsButton', () => ({
    DeleteAllArtifactsButton: () => null,
}));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: () => null,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));

import { DMArtifactsPageClient } from './../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

function setCatalog(over: Record<string, unknown> = {}) {
    h.catalog = {
        count: 1,
        isEmpty: false,
        isLoading: false,
        stats: { artifacts: 8, sets: 3, slots: 5 },
        search: {
            query: { value: '', set: h.setQuery },
            isActive: false,
            items: [],
        },
        view: {
            groups: [],
            bySlot: [
                {
                    slot: 'ring',
                    artifacts: [{ id: 'a1', name: 'Band', slot: 'ring' }],
                },
            ],
        },
        ...over,
    };
}

const renderPage = () =>
    renderWithIntl(
        <DMArtifactsPageClient
            campaignId="c"
            system={{ key: 'dnd5e', modules: [] } as never}
        />,
        { locale: 'en', namespaces: ['common', 'validation', 'artifacts'] }
    );

describe('DMArtifactsPageClient', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setCatalog();
    });
    afterEach(cleanup);

    it('shows the stats banner', async () => {
        await renderPage();

        const banner = screen.getByRole('group');

        expect(banner.textContent).toContain('Slots in use');
        expect(banner.textContent).toContain('8');
    });

    it('shows the empty state without a banner', async () => {
        setCatalog({ isEmpty: true, count: 0 });
        await renderPage();
        expect(screen.getByText('No artifacts yet')).toBeInTheDocument();
        expect(screen.queryByRole('group')).toBeNull();
    });

    it('forwards search input', async () => {
        await renderPage();
        fireEvent.change(
            screen.getByPlaceholderText('Search by name or set'),
            { target: { value: 'ba' } }
        );
        expect(h.setQuery).toHaveBeenCalledWith('ba');
    });
});
