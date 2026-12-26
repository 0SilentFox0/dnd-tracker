// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuestEditor } from '../QuestEditor';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

vi.mock('@/lib/hooks/quests', () => ({
    useQuestActions: () => ({
        save: { isPending: false, mutateAsync: vi.fn() },
        remove: { isPending: false, mutateAsync: vi.fn() },
    }),
}));
vi.mock('@/components/world/nav/MarkerPickerDialog', () => ({
    MarkerPickerDialog: () => null,
}));

afterEach(cleanup);

const open = () => {
    mockMatchMedia(false);

    const onClose = vi.fn();

    renderWithConfirm(<QuestEditor campaignId="c" onClose={onClose} />);

    return onClose;
};

const escape = () =>
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

describe('QuestEditor closed by Escape', () => {
    it('closes at once when nothing was typed', async () => {
        const onClose = open();

        escape();

        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('asks before dropping typed text', async () => {
        const onClose = open();

        fireEvent.change(screen.getByLabelText('quests.name'), {
            target: { value: 'Typed' },
        });
        escape();

        expect(
            await screen.findByText('common.confirm.unsavedTitle')
        ).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole('button', { name: 'common.confirm.leave' })
        );

        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });
});
