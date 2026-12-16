// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowNowCard } from '../ShowNowCard';

import type { ShowState, SlideDeck } from '@/types/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));
vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string }) => (
        <img src={p.src} alt={p.alt} />
    ),
}));

afterEach(cleanup);

const deck = {
    id: 'd1',
    slides: [{ id: 's1' }, { id: 's2', title: 'Two' }, { id: 's3' }],
} as unknown as SlideDeck;

const base = {
    deckId: 'd1',
    deckTitle: 'Tavern',
    slide: { id: 's2', title: 'Two', imageUrl: 'https://x/a.webp' },
    nextImageUrl: 'https://x/n.webp',
} as unknown as ShowState;

describe('ShowNowCard', () => {
    it('renders the title, position and next preview', () => {
        const { container } = render(<ShowNowCard show={base} deck={deck} />);

        expect(screen.getByText('Two')).toBeTruthy();
        expect(screen.getByText(/2\/3/)).toBeTruthy();
        expect(container.querySelector('img[src="https://x/n.webp"]')).toBeTruthy();
    });

    it('shows the lock pill for an audience slide', () => {
        const show = {
            ...base,
            slide: { ...base.slide, audience: ['a', 'b'] },
        } as unknown as ShowState;

        const { container } = render(<ShowNowCard show={show} deck={deck} />);

        expect(container.querySelector('.lucide-lock')).toBeTruthy();
        expect(screen.getByText('2')).toBeTruthy();
    });

    it('shows the empty state without a show', () => {
        render(<ShowNowCard show={null} deck={null} />);

        expect(screen.getByText('rail.noDeck')).toBeTruthy();
    });

    it('shows notes and the hidden badge from the deck, not the scrubbed show', () => {
        const withNotes = {
            id: 'd1',
            slides: [
                { id: 's1' },
                { id: 's2', title: 'Two', notes: 'Secret door', hidden: true },
            ],
        } as unknown as SlideDeck;

        render(<ShowNowCard show={base} deck={withNotes} />);

        expect(screen.getByText('Secret door')).toBeTruthy();
        expect(screen.getByText('rail.hidden')).toBeTruthy();
    });
});
