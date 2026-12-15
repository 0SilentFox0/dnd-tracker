// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeckCard } from '../DeckCard';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { SlideDeckSummary } from '@/types/show';

const deck = { id: 'd1', title: 'Intro', coverUrl: null } as unknown as SlideDeckSummary;

const run = async (removed: boolean) => {
    const remove = vi.fn(async () => removed);

    const { container } = renderWithConfirm(
        <DeckCard deck={deck} href="/x" actions={{ start: vi.fn(), remove }} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'common.actions.delete' }));
    fireEvent.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
            name: 'common.actions.delete',
        })
    );

    await waitFor(() => expect(remove).toHaveBeenCalled());

    return container;
};

import { within } from '@testing-library/react';

describe('DeckCard delete fade', () => {
    afterEach(cleanup);

    it('marks the card leaving after confirm', async () => {
        const container = await run(true);

        expect(container.querySelector('[data-leaving="true"]')).not.toBeNull();
    });

    it('restores the card when the delete fails', async () => {
        const container = await run(false);

        await waitFor(() =>
            expect(container.querySelector('[data-leaving="true"]')).toBeNull()
        );
    });
});
