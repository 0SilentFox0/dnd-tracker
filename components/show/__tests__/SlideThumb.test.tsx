// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideThumb } from '../SlideThumb';

vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: ({ src }: { src: string }) => <img src={src} alt="" />,
}));

afterEach(cleanup);

describe('SlideThumb', () => {
    it('renders the image for an image slide', () => {
        const { container } = render(
            <SlideThumb slide={{ imageUrl: 'https://x/a.webp' }} width={64} height={36} />
        );

        expect(container.querySelector('img')).toBeTruthy();
    });

    it('renders a text tile with the title or the first words', () => {
        const { rerender } = render(
            <SlideThumb slide={{ title: 'Rules', text: 'abc' }} width={64} height={36} label />
        );

        expect(screen.getByTestId('text-slide-thumb')).toBeTruthy();
        expect(screen.getByText('Rules')).toBeTruthy();

        rerender(
            <SlideThumb slide={{ text: 'one two three' }} width={64} height={36} label />
        );

        expect(screen.getByText('one two three')).toBeTruthy();
    });
});
