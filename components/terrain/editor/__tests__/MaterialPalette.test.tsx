// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MaterialPalette } from '../MaterialPalette';

describe('MaterialPalette limit', () => {
    it('disables unused materials and shows a hint when full', () => {
        render(
            <MaterialPalette
                mode="world"
                style="color"
                value="grass"
                onChange={() => {}}
                used={['grass']}
                limit={1}
            />
        );

        const buttons = screen.getAllByRole('button');

        expect(buttons.some((b) => (b as HTMLButtonElement).disabled)).toBe(true);
        expect(screen.getAllByRole('button', { pressed: true })[0]).toBeEnabled();
        expect(screen.getByText(/limit/i)).toBeTruthy();
    });
});

describe('MaterialPalette tiles', () => {
    it('renders a 3-column grid with a texture thumbnail per tile and marks the active one', () => {
        const { container } = render(
            <MaterialPalette mode="world" style="color" value="grass" onChange={() => {}} />
        );

        expect(container.querySelector('.grid-cols-3')).toBeTruthy();
        expect(container.querySelectorAll('img').length).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { pressed: true }).length).toBeGreaterThan(0);
    });
});
