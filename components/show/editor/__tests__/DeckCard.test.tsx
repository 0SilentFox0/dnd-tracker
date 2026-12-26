// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeckCard } from '../DeckCard';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { SlideDeckSummary } from '@/types/media/show';

const deck = {
    id: 'd1',
    title: 'Intro',
    coverUrl: null,
} as unknown as SlideDeckSummary;

const run = async (removeFn: () => Promise<boolean>) => {
    const remove = vi.fn(removeFn);

    const { container } = renderWithConfirm(
        <DeckCard deck={deck} href="/x" actions={{ start: vi.fn(), remove }} />
    );

    fireEvent.click(
        screen.getByRole('button', { name: 'common.actions.delete' })
    );
    fireEvent.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
            name: 'common.actions.delete',
        })
    );

    await waitFor(() => expect(remove).toHaveBeenCalled());

    return container;
};

describe('DeckCard delete fade', () => {
    afterEach(cleanup);

    it('marks the card leaving after confirm', async () => {
        const container = await run(async () => true);

        expect(container.querySelector('[data-leaving="true"]')).not.toBeNull();
    });

    it('restores the card when the delete fails', async () => {
        let settle!: (removed: boolean) => void;

        const container = await run(
            () => new Promise<boolean>((r) => (settle = r))
        );

        expect(container.querySelector('[data-leaving="true"]')).not.toBeNull();

        settle(false);

        await waitFor(() =>
            expect(container.querySelector('[data-leaving="true"]')).toBeNull()
        );
    });
});
