// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UtilityCastButton } from '../UtilityCastButton';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import type { CharacterSheet } from '@/types/characters';
import type { BookSpell } from '@/types/spells';

const cast = vi.fn();

vi.mock('@/lib/hooks/characters', () => ({
    useUtilityCast: () => ({ cast, isPending: false }),
}));
vi.mock('@/components/ui/select-field', () =>
    import('@/components/ui/__tests__/select-field-mock')
);

const spell = (over: Partial<BookSpell> = {}): BookSpell => ({
    id: 's1',
    name: 'Light',
    level: 1,
    executionMode: 'utility',
    ...over,
});

const renderButton = (
    s: BookSpell,
    viewer = { isOwner: true, isDM: false },
    slots = [
        { level: 1, count: 3, current: 3 },
        { level: 2, count: 2, current: 2 },
    ]
) =>
    render(
        <ProfileContext.Provider
            value={{
                campaignId: 'camp',
                characterId: 'hero',
                canEdit: true,
                sheet: { viewer, slots } as unknown as CharacterSheet,
            }}
        >
            <UtilityCastButton spell={s} />
        </ProfileContext.Provider>
    );

describe('UtilityCastButton', () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(cleanup);

    it.each(['native', 'manual'] as const)('absent for %s spells', (mode) => {
        renderButton(spell({ executionMode: mode }));
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('absent without edit rights', () => {
        renderButton(spell(), { isOwner: false, isDM: false });
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('casts at the chosen slot level', () => {
        renderButton(spell());
        fireEvent.change(screen.getByRole('combobox'), {
            target: { value: '2' },
        });
        fireEvent.click(screen.getByRole('button'));
        expect(cast).toHaveBeenCalledWith({ spellId: 's1', castLevel: 2 });
    });

    it('a cantrip is a single button', () => {
        renderButton(spell({ level: 0 }));
        expect(screen.queryByRole('combobox')).toBeNull();
        fireEvent.click(screen.getByRole('button'));
        expect(cast).toHaveBeenCalledWith({ spellId: 's1' });
    });

    it('a ritual sends ritual: true', () => {
        renderButton(spell({ ritual: true }));
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: /cast$/ }));
        expect(cast).toHaveBeenCalledWith({ spellId: 's1', ritual: true });
    });
});
