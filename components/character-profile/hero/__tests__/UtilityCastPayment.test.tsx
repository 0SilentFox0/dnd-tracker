// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UtilityCastButton } from '../UtilityCastButton';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import type {
    CharacterSheet,
    SheetMagicLayer,
} from '@/types/characters/sheet';

const castMock = vi.fn();

vi.mock('@/lib/hooks/characters', () => ({
    useUtilityCast: () => ({ cast: castMock, isPending: false }),
    useCastTargets: () => ({ picks: false, travels: false, selected: [] }),
    useTravelDestinations: () => ({ isPending: false }),
}));

const renderWith = (magicLayer: SheetMagicLayer) =>
    render(
        <ProfileContext.Provider
            value={{
                campaignId: 'camp',
                characterId: 'hero',
                canEdit: true,
                sheet: {
                    viewer: { isOwner: true, isDM: false },
                    magicLayer,
                } as unknown as CharacterSheet,
            }}
        >
            <UtilityCastButton
                spell={{
                    id: 's1',
                    name: 'Light',
                    level: 1,
                    executionMode: 'utility',
                }}
            />
        </ProfileContext.Provider>
    );

const cast = () =>
    fireEvent.click(screen.getByRole('button', { name: /cast$/ }));

const health = { key: 'hp:1', label: '6 HP', health: true as const };

describe('UtilityCastButton payment', () => {
    afterEach(() => {
        cleanup();
        castMock.mockClear();
    });

    it('pays the main reserve by default', () => {
        renderWith({
            pay: 'mana',
            castTitle: 'Pay',
            casts: {
                s1: {
                    options: [{ key: 'pay:1', label: '2 mana' }, health],
                },
            },
        });
        cast();
        expect(castMock).toHaveBeenCalledWith({
            spellId: 's1',
            slotKey: 'pay:1',
        });
    });

    it('never picks health by itself', () => {
        renderWith({
            pay: 'mana',
            castTitle: 'Pay',
            casts: { s1: { options: [health], reason: 'No mana' } },
        });
        expect(screen.getByText('No mana')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: /cast$/ })
        ).toHaveProperty('disabled', true);

        fireEvent.click(screen.getByRole('button', { name: '6 HP' }));
        cast();
        expect(castMock).toHaveBeenCalledWith({
            spellId: 's1',
            slotKey: 'hp:1',
        });
    });

    it('beside the system slots health is an extra that can be dropped', () => {
        renderWith({
            pay: 'system',
            castTitle: 'Pay',
            casts: { s1: { options: [health] } },
        });

        const chip = screen.getByRole('button', { name: '6 HP' });

        fireEvent.click(chip);
        fireEvent.click(chip);
        cast();
        expect(castMock).toHaveBeenCalledWith({ spellId: 's1' });
    });
});
