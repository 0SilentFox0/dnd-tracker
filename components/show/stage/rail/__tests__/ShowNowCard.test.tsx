// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowNowCard } from '../ShowNowCard';

import type { ShowState, SlideDeck } from '@/types/media/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));
vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string }) => (
        <img src={p.src} alt={p.alt} />
    ),
}));

const thumb = vi.hoisted(() => ({
    props: null as null | Record<string, unknown>,
}));

vi.mock('@/components/show/face/layers/ThumbLayers', () => ({
    ThumbLayers: (p: Record<string, unknown>) => {
        thumb.props = p;

        return null;
    },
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
        expect(
            container.querySelector('img[src="https://x/n.webp"]')
        ).toBeTruthy();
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

    it('draws the given layers on the thumb, including a manual layer that is on', () => {
        const manual = {
            id: 'm1',
            type: 'drawing',
            start: 'manual',
            strokes: [],
        };

        render(
            <ShowNowCard show={base} deck={deck} layers={[manual] as never} />
        );

        expect(thumb.props).toMatchObject({ layers: [manual], resolved: true });
    });

    it('renders a text slide as its title and the first line of the body', () => {
        const text = {
            ...base,
            slide: {
                id: 's2',
                kind: 'text',
                title: 'Rules',
                text: '\n**First** line\nsecond',
            },
        } as unknown as ShowState;

        render(<ShowNowCard show={text} deck={deck} />);

        const preview = screen.getByTestId('now-text-slide');

        expect(preview.textContent).toContain('Rules');
        expect(preview.textContent).toContain('First line');
        expect(preview.textContent).not.toContain('second');
    });

    it('lets a long text lead wrap inside the frame instead of one cut line', () => {
        const long = {
            ...base,
            slide: { id: 's2', kind: 'text', text: 'word '.repeat(80) },
        } as unknown as ShowState;

        render(<ShowNowCard show={long} deck={deck} />);

        const lead = screen.getByTestId('now-text-slide').querySelector('p')!;

        expect(lead.className).toContain('line-clamp-2');
        expect(lead.className).toContain('w-full');
        expect(lead.className).toContain('min-w-0');
        expect(lead.className).not.toContain('whitespace-nowrap');
    });
});
