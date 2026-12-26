// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from './sheet-fixture';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import { TransferArtifactDialog } from '@/components/character-profile/tokens/TransferArtifactDialog';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { RosterHero } from '@/types/characters/roster';
import type { SheetArtifact } from '@/types/characters/sheet';

const mocks = vi.hoisted(() => ({
    roster: {
        data: [] as RosterHero[] | undefined,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    },
    mutateAsync: vi.fn(),
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacterRoster: () => mocks.roster,
    useTransferArtifact: () => ({
        mutateAsync: mocks.mutateAsync,
        isPending: false,
    }),
}));

const hero = (
    id: string,
    name: string,
    equipped: RosterHero['equipped'] = {}
): RosterHero => ({
    id,
    name,
    avatar: null,
    type: 'player' as RosterHero['type'],
    equipped,
});

const artifact = {
    id: 'h1',
    name: 'Шолом Світла',
    slot: 'helmet',
    effects: [],
} as unknown as SheetArtifact;

const renderIt = () =>
    renderWithConfirm(
        <ProfileContext.Provider
            value={{
                campaignId: 'camp',
                characterId: 'a',
                sheet: sheetFixture,
                canEdit: true,
            }}
        >
            <TransferArtifactDialog
                artifact={artifact}
                source={{ slot: 'helmet' }}
                open
                onOpenChange={vi.fn()}
            />
        </ProfileContext.Provider>
    );

describe('TransferArtifactDialog', () => {
    afterEach(() => {
        cleanup();
        mocks.mutateAsync.mockReset();
    });

    it('показує інших героїв і обмін', () => {
        mocks.roster.data = [
            hero('a', 'Ліра'),
            hero('b', 'Боромир'),
            hero('c', 'Гімлі', { helmet: { id: 'h2', name: 'Шолом Ночі' } }),
        ];
        renderIt();

        expect(screen.getByText('Боромир')).toBeTruthy();
        expect(screen.getByText('Гімлі')).toBeTruthy();
        expect(screen.queryByText('Ліра')).toBeNull();
        expect(
            screen.getAllByText('characterProfile.transfer.toStash')
        ).toHaveLength(2);
    });

    it('клік і підтвердження викликає передачу', async () => {
        mocks.roster.data = [hero('a', 'Ліра'), hero('b', 'Боромир')];
        mocks.mutateAsync.mockResolvedValue({});
        renderIt();

        fireEvent.click(screen.getByText('Боромир'));
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'characterProfile.transfer.give',
            })
        );

        await waitFor(() =>
            expect(mocks.mutateAsync).toHaveBeenCalledWith({
                slot: 'helmet',
                toCharacterId: 'b',
            })
        );
    });

    it('a failed load of heroes is not shown as having none', () => {
        Object.assign(mocks.roster, { data: undefined, isError: true });
        renderIt();

        expect(screen.getByRole('alert')).toBeTruthy();
        expect(
            screen.queryByText('characterProfile.transfer.noHeroes')
        ).toBeNull();
        mocks.roster.isError = false;
    });

    it('без інших героїв — порожній стан', () => {
        mocks.roster.data = [hero('a', 'Ліра')];
        renderIt();

        expect(
            screen.getByText('characterProfile.transfer.noHeroes')
        ).toBeTruthy();
    });
});
