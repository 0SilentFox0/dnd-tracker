// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const mutate = vi.fn(() => Promise.resolve());

let pending = false;

const characteristics = vi.hoisted(() => ({
    talents: {} as Record<string, number>,
    aLists: [] as string[],
}));

vi.mock('@/systems/wfrpcareers/hooks/useAdvance', () => ({
    useAdvance: () => ({ buy: vi.fn(), isPending: false, error: null }),
}));

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({
        data: [
            {
                id: 'minor-gift',
                name: 'Minor Gift',
                abilities: [
                    {
                        id: 'a1',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'wfrpSpellPick',
                                spellLists: ['Cantrips'],
                                count: 1,
                                xp: 'petty',
                            },
                        ],
                    },
                ],
            },
        ],
    }),
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacter: () => ({
        data: { knownSpells: ['a', 'b'], characteristics },
    }),
    useUpdateCharacter: () => ({ mutateAsync: mutate, get isPending() { return pending; } }),
}));

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({
        data: [
            {
                id: 'a',
                name: 'Aethyric Armour',
                level: 0,
                get lists() {
                    return characteristics.aLists;
                },
                casting: { magic: {} },
            },
            { id: 'b', name: 'Bolt', level: 0, casting: { magic: {} } },
            { id: 'c', name: 'Candle', level: 0, lists: ['Cantrips'], casting: { magic: {} } },
            { id: 'd20', name: 'Fireball', level: 3 },
        ],
    }),
}));

import { KnownSpellsEditor } from '@/systems/wfrpmagic/ui/spells/KnownSpellsEditor';

afterEach(() => {
    cleanup();
    pending = false;
    mutate.mockClear();
});

describe('KnownSpellsEditor', () => {
    it('lists known spells and removes one through the update path', () => {
        render(<KnownSpellsEditor campaignId="c" characterId="h" isDM />);

        expect(screen.getByText('Aethyric Armour')).toBeTruthy();

        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(mutate).toHaveBeenCalledWith({ knownSpells: ['b'] });
    });

    it('disables remove buttons while a save is pending, so a quick second edit cannot overwrite the first', () => {
        pending = true;

        render(<KnownSpellsEditor campaignId="c" characterId="h" isDM />);

        for (const b of screen.getAllByRole('button'))
            if (b.getAttribute('aria-label') != null)
                expect((b as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(mutate).not.toHaveBeenCalled();
    });

    it('shows a player nothing without a spell talent', () => {
        const { container } = render(
            <KnownSpellsEditor campaignId="c" characterId="h" isDM={false} />
        );

        expect(container.textContent).toBe('');
    });

    it('offers a player a pick select for the talent, without the DM free select', () => {
        characteristics.talents = { 'minor-gift': 1 };

        const view = render(
            <KnownSpellsEditor campaignId="c" characterId="h" isDM={false} />
        );

        expect(screen.getByText(/known\.pick .*Minor Gift/)).toBeTruthy();
        expect(screen.getByText('wfrpMagic.ui.sheet.known.choose')).toBeTruthy();
        expect(screen.queryByText('wfrpMagic.ui.sheet.known.add')).toBeNull();

        view.unmount();
        characteristics.talents = {};
    });

    it('offers the priced XP select once the free picks are used', () => {
        characteristics.talents = { 'minor-gift': 1 };
        characteristics.aLists = ['Cantrips'];

        const view = render(
            <KnownSpellsEditor campaignId="c" characterId="h" isDM={false} />
        );

        expect(screen.getByText('wfrpMagic.ui.sheet.known.learn')).toBeTruthy();
        expect(screen.queryByText('wfrpMagic.ui.sheet.known.choose')).toBeNull();

        view.unmount();
        characteristics.talents = {};
        characteristics.aLists = [];
    });
});
