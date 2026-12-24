/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    setQuery: vi.fn(),
    writable: true,
}));

vi.mock('@/systems/d20/hooks/backgrounds/useBackgroundsList', () => ({
    useBackgroundsList: () => h.list,
}));
vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useCanEditContent: () => h.writable,
}));
vi.mock('@/systems/d20/ui/content/backgrounds/CreateBackgroundDialog', () => ({
    CreateBackgroundDialog: () => null,
}));
vi.mock('@/systems/d20/ui/content/backgrounds/BackgroundRow', () => ({
    BackgroundRow: ({ background }: { background: { name: string } }) => (
        <div>{background.name}</div>
    ),
}));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: () => <span>transfer</span>,
}));

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { BackgroundsList } from '@/systems/d20/ui/content/backgrounds/BackgroundsList';

enableRealIntl();

const item = { id: '1', name: 'Acolyte' };

function setList(over: Record<string, unknown> = {}) {
    h.list = {
        items: [item],
        isLoading: false,
        stats: { backgrounds: 4, choices: 9, skills: 6 },
        search: {
            query: { value: '', set: h.setQuery },
            isActive: false,
            items: [item],
        },
        createDialog: { open: false, setOpen: vi.fn() },
        create: vi.fn(),
        remove: vi.fn(),
        ...over,
    };
}

const renderList = () =>
    renderWithIntl(<BackgroundsList campaignId="c" />, {
        locale: 'en',
        namespaces: ['common', 'validation', 'backgrounds'],
    });

describe('BackgroundsList', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.writable = true;
        setList();
    });
    afterEach(cleanup);

    it('shows the stats banner and rows', async () => {
        await renderList();

        const banner = screen.getByRole('group');

        expect(banner.textContent).toContain('Skills granted');
        expect(banner.textContent).toContain('9');
        expect(screen.getByText('Acolyte')).toBeInTheDocument();
    });

    it('shows the empty state without a banner', async () => {
        setList({
            items: [],
            search: { query: { value: '', set: h.setQuery }, items: [] },
        });
        await renderList();
        expect(screen.getByText('No backgrounds yet')).toBeInTheDocument();
        expect(screen.queryByRole('group')).toBeNull();
    });

    it('hides create and transfer for read-only viewers', async () => {
        h.writable = false;
        await renderList();
        expect(screen.queryByText('transfer')).toBeNull();
        expect(screen.queryByText('New background')).toBeNull();
    });

    it('forwards search input', async () => {
        await renderList();
        fireEvent.change(screen.getByPlaceholderText('Search by name'), {
            target: { value: 'ac' },
        });
        expect(h.setQuery).toHaveBeenCalledWith('ac');
    });
});
