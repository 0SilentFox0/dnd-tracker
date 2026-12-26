// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { deleteLevel } = vi.hoisted(() => ({ deleteLevel: vi.fn() }));

vi.mock('@/components/spells/list/card/SpellCard', () => ({
    SpellCard: ({ spell }: { spell: { id: string; name: string } }) => (
        <div data-testid="spell-card">{spell.name}</div>
    ),
}));
vi.mock('@/components/common/dialogs/RenameGroupDialog', () => ({ RenameGroupDialog: () => null }));
vi.mock('@/lib/hooks/spells', () => ({
    useSpellGroupActions: () => ({
        dialogs: { rename: { open: false, setOpen: vi.fn() } },
        state: { newGroupName: '', setNewGroupName: vi.fn() },
        handlers: {
            handleRenameGroup: vi.fn(),
            confirmRemoveAll: vi.fn(),
            openRenameDialog: vi.fn(),
            closeRenameDialog: vi.fn(),
        },
        pending: { isRenaming: false },
    }),
    useDeleteSpellsByLevel: () => ({ mutateAsync: deleteLevel }),
}));

import { SpellCatalog } from '@/components/spells/list/SpellCatalog';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { Spell } from '@/types/content/spells';

afterEach(cleanup);

const mk = (n: number, prefix: string, level: number): Spell[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${prefix}${level}-${i}`, name: `${prefix}${level}-${i}`, level }) as Spell);

type Groups = Array<[string, Array<[number, Spell[]]>]>;

function setup(groups: Groups, isSearching = false) {
    const list = {
        view: { groups, spellGroups: [] },
        search: { isActive: isSearching },
        actions: { removeFromGroup: vi.fn(), moveToGroup: vi.fn() },
    };

    renderWithConfirm(<SpellCatalog campaignId="c1" list={list as never} />);
}

const SMALL: Groups = [
    ['Evocation', [[0, mk(2, 'e', 0)], [3, mk(1, 'e', 3)]]],
    ['Necromancy', [[1, mk(2, 'n', 1)]]],
];

describe('SpellCatalog', () => {
    it('shows rail counts for groups and levels', () => {
        setup(SMALL);
        expect(screen.getByRole('treeitem', { name: /Evocation/ }).textContent).toContain('3');
        expect(screen.getAllByRole('treeitem')).toHaveLength(3);
        fireEvent.click(screen.getByRole('button', { name: /Evocation/ }));
        expect(screen.getAllByRole('treeitem')).toHaveLength(5);
    });

    it('renders all cards for a small catalog', () => {
        setup(SMALL);
        expect(screen.getAllByTestId('spell-card')).toHaveLength(5);
    });

    it('filters to one level when a level child is selected', () => {
        setup(SMALL);
        fireEvent.click(screen.getByRole('button', { name: /Evocation/ }));
        fireEvent.click(screen.getByRole('treeitem', { name: /spellLevels\.3/ }));
        expect(screen.getAllByTestId('spell-card')).toHaveLength(1);
    });

    it('deletes only the shown spells of the level in this group', async () => {
        setup([
            ['Evocation', [[1, mk(2, 'e', 1)]]],
            ['Necromancy', [[1, mk(3, 'n', 1)]]],
        ]);
        fireEvent.click(screen.getAllByRole('button', { name: /deleteLevel\.tooltip/ })[0]);

        const dialog = await screen.findByRole('alertdialog');

        fireEvent.click(within(dialog).getByRole('button', { name: /delete/ }));
        await waitFor(() =>
            expect(deleteLevel).toHaveBeenCalledWith({
                level: 1,
                spellIds: ['e1-0', 'e1-1'],
            })
        );
    });

    it('opens only the first group above the threshold', () => {
        setup([
            ['Evocation', [[1, mk(40, 'e', 1)]]],
            ['Necromancy', [[1, mk(30, 'n', 1)]]],
        ]);
        expect(screen.getAllByTestId('spell-card')).toHaveLength(40);
    });

    it('opens a collapsed group via its toggle', () => {
        setup([
            ['Evocation', [[1, mk(40, 'e', 1)]]],
            ['Necromancy', [[1, mk(30, 'n', 1)]]],
        ]);
        fireEvent.click(
            screen
                .getAllByRole('button', { expanded: false })
                .filter((b) => !b.hasAttribute('aria-label'))[0]
        );
        expect(screen.getAllByTestId('spell-card')).toHaveLength(70);
    });

    it('opens every group while searching', () => {
        setup(
            [
                ['Evocation', [[1, mk(40, 'e', 1)]]],
                ['Necromancy', [[1, mk(30, 'n', 1)]]],
            ],
            true
        );
        expect(screen.getAllByTestId('spell-card')).toHaveLength(70);
    });
});
