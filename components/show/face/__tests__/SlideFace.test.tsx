// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideFace } from '../SlideFace';

vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string; sizes: string }) => (
        <img src={p.src} alt={p.alt} data-sizes={p.sizes} />
    ),
}));

afterEach(cleanup);

const image = {
    id: 's1',
    imageUrl: '/a.png',
    title: 'Tavern',
    caption: 'Warm light',
};

const text = {
    id: 's2',
    kind: 'text' as const,
    title: 'Chapter',
    text: 'Body text',
};

describe('SlideFace', () => {
    it('renders an image slide with alt and caption', () => {
        render(<SlideFace slide={image} variant="stage" />);
        expect(screen.getByRole('img').getAttribute('alt')).toBe('Tavern');
        expect(screen.getByRole('heading').textContent).toBe('Tavern');
        expect(screen.getByText('Warm light')).toBeTruthy();
    });

    it('renders a text slide without an image', () => {
        render(<SlideFace slide={text} variant="stage" />);
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText('Chapter')).toBeTruthy();
        expect(screen.getByText('Body text')).toBeTruthy();
    });

    it('omits the caption when caption=false', () => {
        render(<SlideFace slide={image} variant="stage" caption={false} />);
        expect(screen.queryByText('Warm light')).toBeNull();
    });

    it('differs between stage and canvas', () => {
        const { unmount } = render(<SlideFace slide={image} variant="stage" />);

        const stage = screen.getByRole('img').getAttribute('data-sizes');

        expect(document.querySelector('.animate-in')).not.toBeNull();
        unmount();
        render(<SlideFace slide={image} variant="canvas" />);
        expect(screen.getByRole('img').getAttribute('data-sizes')).not.toBe(
            stage
        );
        expect(document.querySelector('.animate-in')).toBeNull();
    });

    it('text measure is set on the font-sized elements, not the wrapper', () => {
        const { container } = render(<SlideFace slide={text} variant="stage" />);

        expect(container.innerHTML).not.toContain('max-w-[60ch]');
        expect(container.querySelector('.show-text-body')).toBeTruthy();
    });
});

describe('SlideFace stage ink', () => {
    it('uses palette-independent stage ink for caption and text slide', () => {
        const { container, rerender } = render(<SlideFace slide={image} variant="stage" />);

        expect(screen.getByRole('heading').className).toContain('--stage-ink');
        expect(screen.getByText('Warm light').className).toContain('--stage-ink-muted');
        rerender(<SlideFace slide={text} variant="stage" />);
        expect(screen.getByText('Chapter').className).toContain('--stage-ink');

        const textRoot = screen.getByText('Chapter').closest('.absolute');

        expect(textRoot?.className).not.toContain('bg-hud-');
        expect(textRoot?.className).toContain('bg-[var(--palette-art-shadow)]');
        expect(container.innerHTML).not.toMatch(/hud-ink|hud-bone/);
    });
});
