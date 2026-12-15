/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    select: vi.fn(),
    setQuery: vi.fn(),
}));

vi.mock('@/lib/hooks/feats', () => ({ useFeatsList: () => h.list }));
vi.mock('@/components/feats/CreateFeatDialog', () => ({
    CreateFeatDialog: () => null,
}));
vi.mock('@/components/feats/FeatRow', () => ({
    FeatRow: ({ feat }: { feat: { name: string } }) => <div>{feat.name}</div>,
}));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: () => <span>transfer</span>,
}));

import { DMFeatsPageClient } from './../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

const feat = { id: '1', name: 'Alert', type: 'origin' };

function setList(over: Record<string, unknown> = {}) {
    h.list = {
        feats: [feat],
        all: [feat],
        isLoading: false,
        leavingIds: new Set<string>(),
        stats: { feats: 5, types: 2, repeatable: 1 },
        search: {
            query: { value: '', set: h.setQuery },
            isActive: false,
            items: [],
        },
        groups: [{ name: 'origin', items: [feat] }],
        rail: { selected: null, select: h.select },
        createDialog: { open: false, setOpen: vi.fn() },
        actions: { createFeat: vi.fn(), deleteFeat: vi.fn() },
        ...over,
    };
}

const renderPage = () =>
    renderWithIntl(<DMFeatsPageClient campaignId="c" />, {
        locale: 'en',
        namespaces: ['common', 'validation', 'feats'],
    });

describe('DMFeatsPageClient', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setList();
    });
    afterEach(cleanup);

    it('shows the stats banner and feat rows', async () => {
        await renderPage();

        const banner = screen.getByRole('group');

        expect(banner.textContent).toContain('Repeatable');
        expect(banner.textContent).toContain('5');
        expect(screen.getByText('Alert')).toBeInTheDocument();
    });

    it('selects a type from the rail', async () => {
        await renderPage();
        fireEvent.click(screen.getByRole('treeitem', { name: /Origin/ }));
        expect(h.select).toHaveBeenCalledWith('origin');
    });

    it('shows the empty state without a banner', async () => {
        setList({ feats: [], all: [], groups: [] });
        await renderPage();
        expect(screen.getByText('No feats yet')).toBeInTheDocument();
        expect(screen.queryByRole('group')).toBeNull();
    });

    it('forwards search input', async () => {
        await renderPage();
        fireEvent.change(screen.getByPlaceholderText('Search by name'), {
            target: { value: 'al' },
        });
        expect(h.setQuery).toHaveBeenCalledWith('al');
    });
});
