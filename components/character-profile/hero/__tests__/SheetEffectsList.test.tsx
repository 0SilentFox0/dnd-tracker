// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SheetEffectsList } from '../SheetEffectsList';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import type {
    CharacterSheet,
    SheetEffectEntry,
} from '@/types/characters/sheet';

const clock = vi.hoisted(() => ({ gameMinutes: 100 }));

const mutateOk = vi.fn();

vi.mock('@/lib/hooks/campaigns', () => ({
    useGameClock: () => ({ data: { gameMinutes: clock.gameMinutes } }),
}));
vi.mock('@/lib/hooks/characters', () => ({
    useRemoveSheetEffect: () => ({ mutateOk, isPending: false }),
}));

const entry = (id: string, expiresAt: number): SheetEffectEntry => ({
    id,
    spellId: id,
    name: `Spell ${id}`,
    casterId: 'hero',
    casterName: 'Aria',
    expiresAt,
});

const renderList = (
    sheetEffects: SheetEffectEntry[],
    viewer = { isOwner: true, isDM: false }
) =>
    render(
        <ProfileContext.Provider
            value={{
                campaignId: 'camp',
                characterId: 'hero',
                canEdit: true,
                sheet: { viewer, sheetEffects } as unknown as CharacterSheet,
            }}
        >
            <SheetEffectsList />
        </ProfileContext.Provider>
    );

describe('SheetEffectsList', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clock.gameMinutes = 100;
    });
    afterEach(cleanup);

    it('shows live entries with the time left', () => {
        renderList([entry('a', 130)]);
        expect(screen.getByText('Spell a')).toBeTruthy();
        expect(screen.getByText(/30/)).toBeTruthy();
    });

    it('hides an entry once the cached clock has passed it', () => {
        clock.gameMinutes = 130;
        renderList([entry('a', 130), entry('b', 200)]);
        expect(screen.queryByText('Spell a')).toBeNull();
        expect(screen.getByText('Spell b')).toBeTruthy();
    });

    it('renders nothing without live entries', () => {
        const { container } = renderList([]);

        expect(container.firstChild).toBeNull();
    });

    it('the remove button calls the mutation with the entry id', () => {
        renderList([entry('a', 130)]);
        fireEvent.click(screen.getByRole('button'));
        expect(mutateOk).toHaveBeenCalledWith('a');
    });

    it('no remove button for a viewer without rights', () => {
        renderList([entry('a', 130)], { isOwner: false, isDM: false });
        expect(screen.queryByRole('button')).toBeNull();
    });
});
