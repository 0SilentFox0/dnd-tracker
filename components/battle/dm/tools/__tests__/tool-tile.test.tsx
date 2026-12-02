// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Eye } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DmBlock } from '../DmBlock';
import { ToolTile } from '../ToolTile';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('ToolTile', () => {
    it('renders the name and fires onClick', () => {
        const onClick = vi.fn();

        render(<ToolTile tool="weather" icon={Eye} onClick={onClick} />);

        fireEvent.click(screen.getByRole('button', { name: /Погода/ }));

        expect(onClick).toHaveBeenCalledOnce();
    });

    it('shows hint and hotkey in the tooltip on focus', async () => {
        render(<ToolTile tool="playerView" icon={Eye} onClick={vi.fn()} />);

        fireEvent.focus(screen.getByRole('button'));

        const tip = await screen.findAllByText(/Показати бій очима гравця/);

        expect(tip.length).toBeGreaterThan(0);
        expect(document.querySelector('kbd')?.textContent).toBe('P');
    });

    it('compact tile is icon-only with an aria-label', () => {
        render(<ToolTile tool="pKill" icon={Eye} onClick={vi.fn()} compact />);

        const button = screen.getByRole('button', { name: 'Вбити' });

        expect(button.textContent).toBe('');
    });

    it('disabled tile does not fire and keeps the disabled hint', () => {
        const onClick = vi.fn();

        render(
            <ToolTile
                tool="edgeWall"
                icon={Eye}
                onClick={onClick}
                disabled
                disabledHint="Тільки на десктопі"
            />
        );

        const button = screen.getByRole('button');

        fireEvent.click(button);

        expect(onClick).not.toHaveBeenCalled();
        expect(button.hasAttribute('disabled')).toBe(true);
    });
});

describe('DmBlock', () => {
    it('reflects open in aria-expanded and calls onToggle', () => {
        const onToggle = vi.fn();

        const { rerender } = render(
            <DmBlock id="battle" icon={Eye} open={false} onToggle={onToggle}>
                <span>x</span>
            </DmBlock>
        );

        const header = screen.getByRole('button', { name: /Бій/ });

        expect(header.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(header);

        expect(onToggle).toHaveBeenCalledOnce();

        rerender(
            <DmBlock id="battle" icon={Eye} open onToggle={onToggle}>
                <span>x</span>
            </DmBlock>
        );

        expect(
            screen
                .getByRole('button', { name: /Бій/ })
                .getAttribute('aria-expanded')
        ).toBe('true');
    });
});
