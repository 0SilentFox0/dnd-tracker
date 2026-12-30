// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render as renderBare,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellCard } from '../SpellCard';

import '@/lib/test/install-systems';
import { campaignRulesWrapper } from '@/components/spells/__tests__/campaign-rules-wrapper';
import { spellListRow } from '@/lib/utils/spells/list-row';
import type { Spell, SpellGroup } from '@/types/content/spells';

afterEach(cleanup);

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'c1' }) }));

const render = (
    ui: Parameters<typeof renderBare>[0],
    wrapper = campaignRulesWrapper()
) => renderBare(ui, { wrapper });

const spell = (over: Partial<Spell> = {}): Spell =>
    ({
        id: 's1',
        name: 'Fireball',
        level: 3,
        description: 'A bright streak flashes. Then boom.',
        groupId: 'g1',
        icon: null,
        dice: 8,
        cost: 'action',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        spellEffects: [],
        raceModifiers: [],
        spellGroup: { id: 'g1', name: 'Evocation' },
        lists: ['Wizard'],
        ...over,
    }) as Spell;

const GROUPS = [{ id: 'g1', name: 'Evocation' }, { id: 'g2', name: 'Necromancy' }] as SpellGroup[];

function setup(s: Spell) {
    const actions = { onRemoveFromGroup: vi.fn(), onMoveToGroup: vi.fn() };

    render(<SpellCard spell={spellListRow(s)} campaignId="c1" spellGroups={GROUPS} actions={actions} />);

    return actions;
}

const openMenu = () =>
    fireEvent.keyDown(screen.getByRole('button', { name: /card\.menu/ }), { key: 'Enter' });

describe('SpellCard', () => {
    it('keeps a fixed-ratio portrait frame instead of stretching to the text', () => {
        const { container } = render(
            <SpellCard spell={spellListRow(spell())} campaignId="c1" spellGroups={GROUPS} />
        );

        const frame = container.querySelector('.aspect-\\[3\\/4\\]');

        expect(frame).toBeTruthy();
        expect(frame?.className).not.toContain('self-stretch');
    });

    it('renders name, level badge and the lead sentence', () => {
        setup(spell());
        expect(screen.getByText('Fireball')).toBeTruthy();
        expect(screen.getByLabelText(/card\.level/).textContent).toContain('3');
        expect(screen.getByText('A bright streak flashes.')).toBeTruthy();
    });

    it('labels group, target, dice and save next to their icons', () => {
        setup(spell({ dice: 8, targeting: { kind: 'enemy' }, resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' } }));
        expect(screen.getByText('Evocation')).toBeTruthy();
        expect(screen.getByText(/meta\.target\.enemy/)).toBeTruthy();
        expect(screen.getByText(/meta\.dice/)).toBeTruthy();
        expect(screen.getByText(/meta\.save/)).toBeTruthy();
    });

    it('shows no dice or save label for utility spells', () => {
        setup(spell({ dice: 0, targeting: { kind: 'self' } }));
        expect(screen.queryByText(/meta\.dice/)).toBeNull();
        expect(screen.queryByText(/meta\.save/)).toBeNull();
        expect(screen.getByText(/meta\.target\.self/)).toBeTruthy();
    });

    it('does not repeat the level when the imported header already has it', () => {
        setup(spell({ description: 'Level 3 Evocation · Casting Time: Action · Range: 120 feet · Components: V, S · Duration: Instantaneous · Classes: Wizard\n\nBoom.' }));
        expect(screen.getByText('Level 3 Evocation')).toBeTruthy();
        expect(screen.queryByText(/spellLevels/)).toBeNull();
    });

    it('omits stat items that are unknown', () => {
        setup(spell({ dice: 0, componentFlags: null, components: null }));
        expect(screen.queryByText(/stats\.damage/)).toBeNull();
        expect(screen.queryByText(/stats\.components/)).toBeNull();
        expect(screen.getByText(/stats\.time/)).toBeTruthy();
    });

    it('shows concentration only when set', () => {
        setup(spell({ concentration: true }));
        expect(screen.getByText(/card\.concentration/)).toBeTruthy();
        expect(screen.queryByText(/card\.ritual/)).toBeNull();
    });

    it('omits the classes line without lists', () => {
        setup(spell({ lists: [] }));
        expect(screen.queryByText(/card\.classes/)).toBeNull();
    });

    it('removes from group through the menu', async () => {
        const actions = setup(spell());

        openMenu();
        fireEvent.click(await screen.findByRole('menuitem', { name: /card\.removeFromGroup/ }));
        expect(actions.onRemoveFromGroup).toHaveBeenCalledWith('s1');
    });

    it('moves to another group through the menu', async () => {
        const actions = setup(spell());

        openMenu();
        fireEvent.keyDown(await screen.findByRole('menuitem', { name: /card\.moveToGroup/ }), { key: 'ArrowRight' });
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Necromancy' }));
        expect(actions.onMoveToGroup).toHaveBeenCalledWith('s1', 'g2');
    });

    it('offers edit and copy id', async () => {
        setup(spell());
        openMenu();

        const edit = await screen.findByRole('menuitem', { name: /actions\.edit|edit/ });

        expect(edit.getAttribute('href')).toBe('/campaigns/c1/dm/spells/s1/edit');
        expect(screen.getByRole('menuitem', { name: /card\.copyId/ })).toBeTruthy();
    });

    it('shows the price only where the campaign pays its own way', async () => {
        const card = (
            <SpellCard
                spell={spellListRow(spell())}
                campaignId="c1"
                spellGroups={GROUPS}
            />
        );

        render(
            card,
            campaignRulesWrapper({
                payment: 'mana',
                prices: [1, 1, 2, 3, 4, 5, 6, 7, 8],
            })
        );

        expect(await screen.findByText(/spells\.price\.named/)).toBeTruthy();
        cleanup();

        // the lazy price is loaded by now, so an empty card means there is none
        const { container } = render(card);

        await act(async () => {});

        expect(container.querySelector('[data-spell-price]')).toBeNull();
    });
});
