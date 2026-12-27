// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MagicPool } from '../MagicPool';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import type {
    CharacterSheet,
    SheetMagicLayer,
} from '@/types/characters/sheet';

const setMana = vi.fn();

const saveCopies = vi.fn(async () => true);

vi.mock('@/lib/hooks/characters', () => ({
    useMagicResources: () => ({ setMana, saveCopies, isPending: false }),
}));

const renderWith = (magicLayer: SheetMagicLayer, isOwner = true) =>
    render(
        <ProfileContext.Provider
            value={{
                campaignId: 'camp',
                characterId: 'hero',
                canEdit: true,
                sheet: {
                    viewer: { isOwner, isDM: false },
                    rest: { persist: true },
                    spells: [{ id: 'bolt', name: 'Bolt', level: 1 }],
                    magicLayer,
                } as unknown as CharacterSheet,
            }}
        >
            <MagicPool prepare />
        </ProfileContext.Provider>
    );

describe('MagicPool', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    const pool = {
        key: 'pool:magic:mana',
        name: 'Mana',
        color: '#123456',
        view: 'bar' as const,
        current: 3,
        max: 6,
    };

    it('spends one mana', () => {
        renderWith({ pay: 'mana', castTitle: '', pool });
        fireEvent.click(screen.getByRole('button', { name: /manaSpend/ }));
        expect(setMana).toHaveBeenCalledWith(pool, 2);
    });

    it('is read only for another player', () => {
        renderWith({ pay: 'mana', castTitle: '', pool }, false);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('prepares up to the capacity and keeps a spent copy', () => {
        renderWith({
            pay: 'copies',
            castTitle: '',
            capacity: { 1: 2 },
            copies: [
                {
                    key: '1:bolt',
                    spellId: 'bolt',
                    name: 'Bolt',
                    level: 1,
                    total: 1,
                    left: 0,
                },
            ],
        });
        fireEvent.click(screen.getByRole('button', { name: /prepare$/ }));

        // a disabled icon button loses its tooltip wrapper, so it is looked up anew
        const button = (name: RegExp) => screen.getByRole('button', { name });

        expect(button(/removeCopy/)).toHaveProperty('disabled', true);
        fireEvent.click(button(/addCopy/));
        expect(button(/addCopy/)).toHaveProperty('disabled', true);
        fireEvent.click(screen.getByRole('button', { name: /prepareSave/ }));
        expect(saveCopies).toHaveBeenCalledWith({ '1:bolt': 2 });
    });
});
