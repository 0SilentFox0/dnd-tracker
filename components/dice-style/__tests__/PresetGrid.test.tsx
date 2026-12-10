// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PresetGrid } from '../PresetGrid';

afterEach(cleanup);

describe('PresetGrid', () => {
    it('renders twelve preset buttons and a non-interactive Custom status', () => {
        render(<PresetGrid value="obsidian" onPick={vi.fn()} />);

        const buttons = screen.getAllByRole('button');

        expect(buttons).toHaveLength(12);
        expect(
            screen
                .getByRole('button', { name: /presets\.obsidian/ })
                .getAttribute('aria-pressed')
        ).toBe('true');
        expect(
            screen
                .getByRole('button', { name: /presets\.classic/ })
                .getAttribute('aria-pressed')
        ).toBe('false');
        expect(
            screen.queryByRole('button', { name: /presets\.custom/ })
        ).toBeNull();
        expect(
            screen
                .getByText('diceStyle.presets.custom')
                .closest('[aria-current]')
        ).toBeNull();
    });

    it('marks Custom when no preset is active and picks on click', () => {
        const onPick = vi.fn();

        render(<PresetGrid value={null} onPick={onPick} />);

        expect(
            screen
                .getByText('diceStyle.presets.custom')
                .closest('[aria-current]')
        ).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /presets\.bone/ }));

        expect(onPick).toHaveBeenCalledWith('bone');
    });
});
