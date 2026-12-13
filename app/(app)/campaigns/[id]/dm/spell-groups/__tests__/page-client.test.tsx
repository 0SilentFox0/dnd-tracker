/**
 * @vitest-environment happy-dom
 */
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    setQuery: vi.fn(),
}));

vi.mock('@/lib/hooks/spells', () => ({ useSpellGroupsList: () => h.list }));
vi.mock('@/components/spells/dialogs/CreateSpellGroupDialog', () => ({
    CreateSpellGroupDialog: () => null,
}));
vi.mock('@/components/spells/groups/SpellGroupRow', () => ({
    SpellGroupRow: ({ group }: { group: { name: string } }) => (
        <div>{group.name}</div>
    ),
}));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: () => <span>transfer</span>,
}));

import { DMSpellGroupsPageClient } from './../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

const group = { id: '1', name: 'Evocation' };

function setList(over: Record<string, unknown> = {}) {
    h.list = {
        groups: [group],
        all: [group],
        isLoading: false,
        stats: { groups: 8, withIcon: 7, colored: 6 },
        search: {
            query: { value: '', set: h.setQuery },
            isActive: false,
            items: [],
        },
        openGroup: vi.fn(),
        ...over,
    };
}

const renderPage = () =>
    renderWithIntl(<DMSpellGroupsPageClient campaignId="c" />, {
        locale: 'en',
        namespaces: ['common', 'validation', 'spells'],
    });

describe('DMSpellGroupsPageClient', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setList();
    });
    afterEach(cleanup);

    it('shows the stats banner and rows', async () => {
        await renderPage();

        expect(screen.getByRole('group').textContent).toContain('With icon');
        expect(screen.getByText('Evocation')).toBeInTheDocument();
    });

    it('shows the empty state without groups', async () => {
        setList({ groups: [], all: [] });

        await renderPage();

        expect(screen.getByText('No schools of magic yet')).toBeInTheDocument();
        expect(screen.queryByRole('group')).toBeNull();
    });
});
