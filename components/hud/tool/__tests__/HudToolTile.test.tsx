// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Eye } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HudToolTile } from '../HudToolTile';

afterEach(cleanup);

const label = { name: 'Pen', hint: 'Draw freehand', hotkey: 'P' };

describe('HudToolTile', () => {
    it('compact tile is icon-only with an aria-label', () => {
        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                variant="compact"
            />
        );

        expect(screen.getByRole('button', { name: 'Pen' }).textContent).toBe(
            ''
        );
    });

    it('focus shows name, hint and hotkey', async () => {
        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                variant="compact"
            />
        );
        fireEvent.focus(screen.getByRole('button'));

        expect(
            (await screen.findAllByText(/Pen — Draw freehand/)).length
        ).toBeGreaterThan(0);
        expect(document.querySelector('kbd')?.textContent).toBe('P');
    });

    it('active is pressed and lit', () => {
        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                state={{ active: true }}
                variant="compact"
            />
        );

        const button = screen.getByRole('button');

        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.className).toContain('hud-frame-lit');
    });

    it('danger marks the tile so the cell colour turns red, unless lit', () => {
        const { rerender } = render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                state={{ danger: true }}
                variant="compact"
            />
        );

        expect(screen.getByRole('button').hasAttribute('data-danger')).toBe(
            true
        );

        rerender(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                state={{ danger: true, active: true }}
                variant="compact"
            />
        );

        expect(screen.getByRole('button').hasAttribute('data-danger')).toBe(
            false
        );
    });

    it('disabled does not fire and shows the disabled hint', async () => {
        const onClick = vi.fn();

        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={onClick}
                state={{ disabled: true, disabledHint: 'Not now' }}
            />
        );
        fireEvent.click(screen.getByRole('button'));
        expect(onClick).not.toHaveBeenCalled();
        fireEvent.focus(
            screen.getByRole('button').parentElement as HTMLElement
        );
        expect((await screen.findAllByText(/Not now/)).length).toBeGreaterThan(
            0
        );
    });

    it('showKey renders the hotkey inside a compact tile', () => {
        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                variant="compact-key"
            />
        );

        expect(screen.getByRole('button', { name: 'Pen' }).textContent).toBe(
            'P'
        );
    });

    it('without showKey the hotkey stays in the tooltip only', () => {
        render(
            <HudToolTile
                label={label}
                icon={Eye}
                onClick={vi.fn()}
                variant="compact"
            />
        );

        expect(
            screen.getByRole('button', { name: 'Pen' }).textContent
        ).not.toContain('P');
    });
});
