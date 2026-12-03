// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mutate = vi.fn(() => Promise.resolve());

let pending = false;

vi.mock('@/lib/hooks/characters', () => ({
    useCharacter: () => ({ data: { knownSpells: ['a', 'b'] } }),
    useUpdateCharacter: () => ({ mutateAsync: mutate, get isPending() { return pending; } }),
}));

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({
        data: [
            {
                id: 'a',
                name: 'Aethyric Armour',
                level: 0,
                casting: { magic: {} },
            },
            { id: 'b', name: 'Bolt', level: 0, casting: { magic: {} } },
            { id: 'd20', name: 'Fireball', level: 3 },
        ],
    }),
}));

import { KnownSpellsEditor } from '@/systems/wfrp/ui/spells/KnownSpellsEditor';

afterEach(() => {
    cleanup();
    pending = false;
    mutate.mockClear();
});

describe('KnownSpellsEditor', () => {
    it('lists known spells and removes one through the update path', () => {
        render(<KnownSpellsEditor campaignId="c" characterId="h" />);

        expect(screen.getByText('Aethyric Armour')).toBeTruthy();

        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(mutate).toHaveBeenCalledWith({ knownSpells: ['b'] });
    });

    it('disables remove buttons while a save is pending, so a quick second edit cannot overwrite the first', () => {
        pending = true;

        render(<KnownSpellsEditor campaignId="c" characterId="h" />);

        for (const b of screen.getAllByRole('button'))
            if (b.getAttribute('aria-label') != null)
                expect((b as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(screen.getAllByRole('button')[0]);

        expect(mutate).not.toHaveBeenCalled();
    });
});
