// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from '../../__tests__/sheet-fixture';
import { ProfileProvider } from '../../ProfileContext';
import { SheetRollDialog } from '../SheetRollDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { SheetRest } from '@/types/characters';

const h = vi.hoisted(() => ({
    roll: {
        mutateAsync: vi.fn(async () => ({
            kind: 'check',
            label: 'Скритність',
            rolls: [11, 20],
            roll: 20,
            mod: 4,
            bonus: 2,
            total: 26,
            mode: 'advantage',
            autoFail: false,
            inspirationUsed: true,
        })),
        isPending: false,
    },
}));

vi.mock('@/lib/hooks/account', async (orig) => ({
    ...(await orig<object>()),
    useDiceStyle: () => ({ style: {}, saved: null, isLoading: false }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useSheetRoll: () => h.roll,
}));
vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: (_id: string, key: string) => ({
        system: { key, modules: ['inspiration'] },
    }),
}));
vi.mock('@/components/dice/DiceStage', () => ({
    DiceStage: () => null,
}));

const rest: SheetRest = {
    persist: false,
    hp: null,
    dead: false,
    exhaustion: 0,
    shortRestOpen: false,
    hitDice: [],
    charges: [],
    arcaneRecovery: null,
    inspiration: true,
    xp: null,
};

describe('SheetRollDialog', () => {
    afterEach(cleanup);

    it('rolls on the server with inspiration and shows the total', async () => {
        mockMatchMedia(false);
        renderWithConfirm(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{ ...sheetFixture, rest }}
                canEdit={false}
            >
                <SheetRollDialog
                    request={{
                        label: 'Скритність',
                        subject: { kind: 'check', skill: 'stealth' },
                    }}
                    onClose={() => {}}
                />
            </ProfileProvider>
        );

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'inspiration.label',
            })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'rest.sheetRoll.roll' })
        );

        await waitFor(() => expect(screen.getByText('26')).toBeTruthy());
        expect(h.roll.mutateAsync).toHaveBeenCalledWith({
            kind: 'check',
            skill: 'stealth',
            useInspiration: true,
        });
    });

    it('does not resend inspiration on a second throw after it was spent', async () => {
        mockMatchMedia(false);
        h.roll.mutateAsync.mockClear();
        renderWithConfirm(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{ ...sheetFixture, rest }}
                canEdit={false}
            >
                <SheetRollDialog
                    request={{
                        label: 'Скритність',
                        subject: { kind: 'check', skill: 'stealth' },
                    }}
                    onClose={() => {}}
                />
            </ProfileProvider>
        );

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'inspiration.label',
            })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'rest.sheetRoll.roll' })
        );
        await waitFor(() => expect(screen.getByText('26')).toBeTruthy());
        fireEvent.click(
            screen.getByRole('button', { name: 'rest.sheetRoll.roll' })
        );

        await waitFor(() =>
            expect(h.roll.mutateAsync).toHaveBeenCalledTimes(2)
        );
        expect(h.roll.mutateAsync).toHaveBeenLastCalledWith({
            kind: 'check',
            skill: 'stealth',
        });
    });

    it('rolls a plain check instantly without opening a dialog', async () => {
        mockMatchMedia(false);

        const onClose = vi.fn();

        renderWithConfirm(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{
                    ...sheetFixture,
                    rest: { ...rest, inspiration: false },
                }}
                canEdit={false}
            >
                <SheetRollDialog
                    request={{
                        label: 'Скритність',
                        subject: { kind: 'check', skill: 'stealth' },
                    }}
                    onClose={onClose}
                />
            </ProfileProvider>
        );

        await waitFor(() =>
            expect(screen.getByRole('status').textContent).toContain('26')
        );
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
