// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DraftBanner } from '@/components/characters/player-draft/DraftBanner';
import { NoCharacterState } from '@/components/characters/player-draft/NoCharacterState';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { AbilityScoresPicker } from '@/systems/d20/ui/hero/quiz/player/AbilityScoresPicker';

const returnWithNote = vi.fn().mockResolvedValue(undefined);

const approve = vi.fn();

vi.mock('@/lib/hooks/characters', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/characters')>()),
    useReviewCharacter: () => ({
        approve,
        returnWithNote,
        isPending: false,
    }),
    useWithdrawDraft: () => ({ withdraw: vi.fn(), isPending: false }),
}));

import { ReviewActions } from '@/components/characters/review/ReviewActions';

describe('characters components render keys', () => {
    afterEach(cleanup);

    it('DraftBanner: статус, коментар DM і кнопка власника', () => {
        render(<DraftBanner campaignId="c1" characterId="ch1" note="Дописати" isOwner />);

        expect(screen.getByText('characters.draftBanner.pending')).toBeTruthy();
        expect(
            screen.getByText('characters.draftBanner.note {"note":"Дописати"}')
        ).toBeTruthy();
        expect(
            screen.getByRole('link', { name: 'characters.draftBanner.edit' })
        ).toBeTruthy();
    });

    it('NoCharacterState: створити і згенерувати лише якщо дозволено', () => {
        const { rerender } = render(
            <NoCharacterState campaignId="c1" canCreate canGenerate />
        );

        expect(
            screen.getByRole('link', { name: 'characters.noCharacter.create' })
        ).toBeTruthy();
        expect(
            screen.getByRole('link', {
                name: 'characters.noCharacter.generate',
            })
        ).toBeTruthy();
        rerender(<NoCharacterState campaignId="c1" canCreate />);
        expect(
            screen.queryByRole('link', {
                name: 'characters.noCharacter.generate',
            })
        ).toBeNull();
        rerender(<NoCharacterState campaignId="c1" canCreate={false} />);
        expect(
            screen.queryByRole('link', {
                name: 'characters.noCharacter.create',
            })
        ).toBeNull();
    });

    it('AbilityScoresPicker: point-buy показує витрати з бюджетом', () => {
        const form = {
            values: {
                strength: 8,
                dexterity: 8,
                constitution: 8,
                intelligence: 8,
                wisdom: 8,
                charisma: 8,
            },
            setScore: vi.fn(),
            method: 'pointBuy',
            setMethod: vi.fn(),
        };

        render(
            <AbilityScoresPicker
                form={form as never}
                scoreStatus={{ valid: true, spent: 0 }}
                reveal={
                    { rolling: false, settled: new Set(), display: {} } as never
                }
            />
        );

        expect(
            screen.getByText(
                'characters.draft.scores.spent {"spent":0,"budget":27}'
            )
        ).toBeTruthy();
        expect(
            screen.getByText(
                'characters.draft.scores.pointBuy' + ' {"budget":27}'
            )
        ).toBeTruthy();
    });

    it('ReviewActions: повернення з коментарем і помилка', async () => {
        returnWithNote.mockRejectedValueOnce(new Error(''));
        renderWithConfirm(
            <ReviewActions campaignId="c1" characterId="ch1" name="Арвен" />
        );

        expect(screen.getByText('characters.review.panelTitle')).toBeTruthy();
        fireEvent.click(
            screen.getByRole('button', {
                name: 'characters.review.returnWithNote',
            })
        );
        expect(
            await screen.findByPlaceholderText(
                'characters.review.notePlaceholder'
            )
        ).toBeTruthy();
    });

    it('ReviewActions: names the kit items the campaign does not have', async () => {
        approve.mockResolvedValueOnce({ kitSkipped: ['flail', 'chain mail'] });
        renderWithConfirm(
            <ReviewActions campaignId="c1" characterId="ch1" name="Арвен" />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'characters.review.approve' })
        );

        const dialog = await screen.findByRole('alertdialog');

        fireEvent.click(
            within(dialog).getByRole('button', {
                name: 'characters.review.approve',
            })
        );

        expect(
            await screen.findByText(/choices\.kit\.skipped.*flail, chain mail/)
        ).toBeTruthy();
    });
});
