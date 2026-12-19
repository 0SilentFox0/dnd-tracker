// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SwatchGrid, SwatchTile } from '../SwatchTile';

afterEach(cleanup);

describe('SwatchTile', () => {
    it('renders a 16:10 card with a description', () => {
        const { container } = render(
            <SwatchTile variant="card" label="Painted" description="Soft colors" active={false} onSelect={vi.fn()} color="#444" />
        );

        expect(screen.getByText('Soft colors')).toBeTruthy();
        expect(container.querySelector('.aspect-\\[16\\/10\\]')).toBeTruthy();
    });

    it('keeps the square tile by default and hides the description', () => {
        const { container } = render(<SwatchTile label="Sand" description="x" active onSelect={vi.fn()} />);

        expect(container.querySelector('.aspect-square')).toBeTruthy();
        expect(screen.queryByText('x')).toBeNull();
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
