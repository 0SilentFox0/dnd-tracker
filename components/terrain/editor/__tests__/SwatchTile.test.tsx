// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SwatchGrid, SwatchTile } from '../SwatchTile';

afterEach(cleanup);

describe('SwatchTile', () => {
    it('renders a 16:10 card with a description', () => {
        const { container } = render(
            <SwatchTile card={{ description: 'Soft colors' }} label="Painted" active={false} onSelect={vi.fn()} art={{ color: "#444" }} />
        );

        expect(screen.getByText('Soft colors')).toBeTruthy();
        expect(container.querySelector('.aspect-\\[16\\/10\\]')).toBeTruthy();
    });

    it('keeps the square tile by default', () => {
        const { container } = render(<SwatchTile label="Sand" active onSelect={vi.fn()} />);

        expect(container.querySelector('.aspect-square')).toBeTruthy();
    });

    it('toggle exposes aria-pressed and greys when off', () => {
        const onSelect = vi.fn();

        render(<SwatchTile toggle label="Trees" active={false} onSelect={onSelect} />);

        const button = screen.getByRole('button', { name: 'Trees' });

        expect(button).toHaveAttribute('aria-pressed', 'false');
        expect(button.className).toContain('grayscale');

        fireEvent.click(button);

        expect(onSelect).toHaveBeenCalled();
    });

    it('SwatchGrid honours cols', () => {
        render(<SwatchGrid label="g" cols={2}>x</SwatchGrid>);

        expect(screen.getByRole('group', { name: 'g' }).className).toContain('grid-cols-2');
    });
});
