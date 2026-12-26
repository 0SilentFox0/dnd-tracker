// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowDeckStrip } from '../stage/ShowDeckStrip';

import type { ShowControl } from '@/lib/hooks/show';

const deck = {
    id: 'd1',
    title: 'Д',
    scenarioPageId: null,
    updatedAt: '',
    slides: [
        { id: 'slide-0001', imageUrl: 'https://a/1.webp' },
        {
            id: 'slide-0002',
            imageUrl: 'https://a/2.webp',
            audience: ['h1', 'h2'],
            hidden: true,
        },
    ],
};

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));
vi.mock('@/lib/hooks/show', () => ({
    useDecks: () => ({ data: [{ id: 'd1', title: 'Д', slideCount: 2 }] }),
    useDeck: () => ({ data: deck }),
}));

afterEach(cleanup);

describe('ShowDeckStrip: аудиторія', () => {
    it('🔒 і без кнопки заглушки лише на обмеженому слайді', () => {
        render(
            <ShowDeckStrip
                campaignId="c1"
                show={null}
                control={{ send: vi.fn() } as unknown as ShowControl}
                sceneId={undefined}
            />
        );

        expect(
            screen.getAllByLabelText(/show.deckStrip.audience/)
        ).toHaveLength(1);
        expect(
            screen.getAllByLabelText('show.deckStrip.makeCover')
        ).toHaveLength(1);
    });
});

describe('ShowDeckStrip orientation', () => {
    const renderStrip = (orientation?: 'row' | 'grid') =>
        render(
            <ShowDeckStrip
                campaignId="c1"
                show={null}
                control={{ send: vi.fn() } as unknown as ShowControl}
                orientation={orientation}
            />
        );

    it('grid lays thumbs out without horizontal scroll', () => {
        renderStrip('grid');

        const list = screen.getByRole('list');

        expect(list.className).toContain('grid');
        expect(list.className).not.toContain('overflow-x-auto');
    });

    it('row is the default', () => {
        renderStrip();

        expect(screen.getByRole('list').className).toContain('overflow-x-auto');
    });
});

describe('ShowDeckStrip hidden slides', () => {
    it('dims a hidden slide, marks it and still opens it on click', () => {
        const send = vi.fn();

        render(
            <ShowDeckStrip
                campaignId="c1"
                show={null}
                control={{ send } as unknown as ShowControl}
            />
        );

        expect(screen.getAllByLabelText('show.hiddenMark')).toHaveLength(1);

        fireEvent.click(screen.getByLabelText(/show.slide/, { selector: '[aria-label*="2"]' }));

        expect(send).toHaveBeenCalledWith({
            action: 'open',
            deckId: 'd1',
            slideId: 'slide-0002',
        });
    });

    it('a double click on a slide sends one command', () => {
        const send = vi.fn();

        render(
            <ShowDeckStrip
                campaignId="c1"
                show={null}
                control={{ send } as unknown as ShowControl}
            />
        );

        const slide = screen.getByLabelText(/show.slide/, {
            selector: '[aria-label*="2"]',
        });

        fireEvent.click(slide, { detail: 1 });
        fireEvent.click(slide, { detail: 2 });

        expect(send).toHaveBeenCalledTimes(1);
    });
});

describe('ShowDeckStrip contained scroll', () => {
    it('scrolls only the list, never the ancestors', () => {
        const scrollIntoView = vi.fn();

        HTMLElement.prototype.scrollIntoView = scrollIntoView;

        const rect = vi
            .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: HTMLElement) {
                const top = this.tagName === 'LI' ? 300 : 0;

                return { top, bottom: top + 100 } as DOMRect;
            });

        render(
            <ShowDeckStrip
                campaignId="c1"
                show={
                    {
                        deckId: 'd1',
                        slide: { id: 'slide-0002' },
                    } as never
                }
                control={{ send: vi.fn() } as unknown as ShowControl}
                orientation="grid"
                contained
            />
        );

        expect(screen.getByRole('list').scrollTop).toBe(300);
        expect(scrollIntoView).not.toHaveBeenCalled();
        rect.mockRestore();
        delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    });
});
