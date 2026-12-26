// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from '../../__tests__/sheet-fixture';
import { ProfileProvider } from '../../ProfileContext';
import { SheetRollDialog } from '../SheetRollDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { SheetRest } from '@/types/characters/sheet';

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

    describe('instant rolls', () => {
        const check = {
            kind: 'check',
            label: 'Скритність',
            rolls: [1],
            roll: 1,
            mod: 4,
            bonus: 2,
            total: 7,
            mode: 'normal',
            autoFail: false,
            inspirationUsed: false,
        };

        const damage = {
            kind: 'damage',
            label: 'Рапіра',
            dice: [
                { sides: 8, value: 4 },
                { sides: 8, value: 3 },
            ],
            flat: 2,
            total: 9,
            crit: true,
        };

        function rollInstantly(subject: object, answer: Promise<unknown>) {
            mockMatchMedia(false);
            h.roll.mutateAsync.mockClear();
            h.roll.mutateAsync.mockReturnValueOnce(answer as never);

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
                        request={{ label: 'Кидок', subject: subject as never }}
                        onClose={onClose}
                    />
                </ProfileProvider>
            );

            return onClose;
        }

        it.each([
            ['a natural one', check, '7', '1 +6', 'text-hud-danger'],
            [
                'an automatic failure',
                { ...check, autoFail: true },
                '✕',
                'rest.sheetRoll.autoFail',
                'text-hud-ink',
            ],
            [
                'critical damage',
                damage,
                '9',
                '4 + 3 +2',
                'text-hud-accent-fg',
            ],
        ])('%s flashes its total', async (_, answer, total, detail, tone) => {
            const onClose = rollInstantly(
                { kind: answer.kind },
                Promise.resolve(answer)
            );

            const flash = await screen.findByRole('status');

            expect(flash.querySelector('b')).toHaveTextContent(total);
            expect(flash.querySelector('b')).toHaveClass(tone);
            expect(flash).toHaveTextContent(detail);
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
            expect(h.roll.mutateAsync).toHaveBeenCalledTimes(1);
        });

        it('a failed request is told in a notice and closes the roll', async () => {
            const onClose = rollInstantly(
                { kind: 'check', skill: 'stealth' },
                Promise.reject(new Error('Сервер мовчить'))
            );

            expect(await screen.findByText('Сервер мовчить')).toBeTruthy();
            expect(screen.queryByRole('status')).toBeNull();
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });
});
