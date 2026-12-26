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

vi.mock('@/systems/skilltrees/hooks', () => ({
    useSkillsList: () => h.list,
}));

vi.mock(
    '@/systems/skilltrees/ui/content/skills/list/SkillGroupAccordion',
    () => ({
        SkillGroupAccordion: ({ groupName }: { groupName: string }) => (
            <div data-testid="group-body">{groupName}</div>
        ),
    })
);

vi.mock(
    '@/systems/skilltrees/ui/content/skills/list/SkillsListActions',
    () => ({
        SkillsListActions: () => <span>list-actions</span>,
    })
);

vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { UNGROUPED_KEY } from '@/lib/constants/content/ungrouped';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { SkillsList } from '@/systems/skilltrees/ui/content/skills/SkillsList';

enableRealIntl();

const skill = (id: string, name: string) => ({
    id,
    campaignId: 'c',
    name,
    description: '',
    icon: null,
    spell: null,
});

function setList(over: Record<string, unknown> = {}) {
    const groups = [
        { name: 'Attack', skills: [skill('1', 'Bash')], color: 'red' },
        { name: UNGROUPED_KEY, skills: [skill('2', 'Loose')] },
    ];

    h.list = {
        skills: [skill('1', 'Bash'), skill('2', 'Loose')],
        isLoading: false,
        search: {
            query: { value: '', set: h.setQuery },
            isActive: false,
            items: [],
        },
        groups,
        visibleGroups: groups,
        stats: { skills: 7, categories: 3, effects: 11 },
        rail: { selected: null, select: h.select },
        actions: {
            deleteSkill: vi.fn(),
            duplicateSkill: vi.fn(),
            removeAll: vi.fn(),
        },
        ...over,
    };
}

const renderList = () =>
    renderWithIntl(
        <ConfirmProvider>
            <SkillsList campaignId="c" />
        </ConfirmProvider>,
        { locale: 'en', namespaces: ['common', 'validation', 'skills'] }
    );

describe('SkillsList', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setList();
    });
    afterEach(cleanup);

    it('shows the stats banner from the hook', async () => {
        await renderList();

        const banner = screen.getByRole('group');

        expect(banner.textContent).toContain('7');
        expect(banner.textContent).toContain('3');
        expect(banner.textContent).toContain('11');
        expect(banner.textContent).toContain('Effects');
    });

    it('shows the loading state without a banner', async () => {
        setList({ skills: [], isLoading: true });
        await renderList();
        expect(screen.queryByRole('group')).toBeNull();
        expect(screen.getByText('Loading skills…')).toBeInTheDocument();
    });

    it('shows the empty state without a banner', async () => {
        setList({ skills: [], groups: [], visibleGroups: [] });
        await renderList();
        expect(screen.getByText('No skills yet')).toBeInTheDocument();
        expect(screen.queryByRole('group')).toBeNull();
    });

    it('lists groups in the rail with the translated ungrouped label', async () => {
        await renderList();

        const tree = screen.getByRole('tree');

        expect(tree.textContent).toContain('Attack');
        expect(tree.textContent).toContain('No main skill');
        expect(tree.textContent).not.toContain(UNGROUPED_KEY);
    });

    it('selects a group from the rail', async () => {
        await renderList();
        fireEvent.click(screen.getByRole('treeitem', { name: /Attack/ }));
        expect(h.select).toHaveBeenCalledWith('Attack');
    });

    it('forwards search input', async () => {
        await renderList();
        fireEvent.change(
            screen.getByPlaceholderText('Search by name or main skill'),
            {
                target: { value: 'ba' },
            }
        );
        expect(h.setQuery).toHaveBeenCalledWith('ba');
    });
});
