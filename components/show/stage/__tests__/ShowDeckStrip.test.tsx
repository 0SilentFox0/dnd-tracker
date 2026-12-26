// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowDeckStrip } from '../ShowDeckStrip';

import type { ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/media/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));

vi.mock('@/lib/hooks/show', () => ({
    useDecks: () => ({
        data: [
            { id: 'd1', title: 'Chase', slideCount: 2 },
            { id: 'd2', title: 'Tavern', slideCount: 1 },
        ],
    }),
    useDeck: () => ({
        data: {
            id: 'd1',
            title: 'Chase',
            slides: [
                { id: 's1', imageUrl: 'a' },
                { id: 's2', imageUrl: 'b', hidden: true },
            ],
        },
    }),
}));

vi.mock('@/components/show/SlideThumb', () => ({
    SlideThumb: () => <span data-testid="thumb" />,
}));

afterEach(cleanup);

const show = { deckId: 'd1', slide: { id: 's2' } } as unknown as ShowState;

const mount = (orientation: 'row' | 'grid' = 'row') => {
    const control = { send: vi.fn(), pending: false } as unknown as ShowControl;

    render(
        <ShowDeckStrip
            campaignId="c1"
            show={show}
            control={control}
            orientation={orientation}
        />
    );

    return control;
};

describe('ShowDeckStrip row', () => {
    it('lights the current thumb and numbers every thumb', () => {
        mount();

        const current = document.querySelector('[aria-current="true"]')!;

        expect(current.className).toContain('hud-frame-lit');
        expect(current.className).not.toContain('ring-2');

        const numbers = [...document.querySelectorAll('[data-slide-number]')].map(
            (n) => n.textContent
        );

        expect(numbers).toEqual(['1', '2']);
        expect(screen.getByRole('img', { name: 'hiddenMark' })).toBeTruthy();
    });

    it('the deck menu shows the deck title and opens another deck', () => {
        const control = mount();

        const trigger = screen.getByRole('button', { name: 'deckStrip.deck' });

        expect(trigger.textContent).toContain('Chase');

        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Tavern (1)' }));

        expect(control.send).toHaveBeenCalledWith({ action: 'open', deckId: 'd2' });
    });

    it('grid keeps the select and the lit current thumb', () => {
        mount('grid');

        expect(screen.getByRole('combobox', { name: 'deckStrip.deck' })).toBeTruthy();
        expect(
            document.querySelector('[aria-current="true"]')!.className
        ).toContain('hud-frame-lit');
    });
});
