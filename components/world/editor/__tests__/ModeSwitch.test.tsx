// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ModeSwitch } from '../ModeSwitch';

import { render as renderUk } from '@/components/ui/__tests__/uk-intl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const render = (ui: React.ReactElement) =>
    renderUk(<TooltipProvider>{ui}</TooltipProvider>);

describe('ModeSwitch', () => {
    it('exposes the current mode with aria-pressed', () => {
        render(<ModeSwitch value="build" onChange={vi.fn()} />);

        expect(
            screen
                .getByRole('button', { name: 'Побудова' })
                .getAttribute('aria-pressed')
        ).toBe('true');
        expect(
            screen
                .getByRole('button', { name: 'Гра' })
                .getAttribute('aria-pressed')
        ).toBe('false');
    });

    it('switches to the other mode and ignores the active one', () => {
        const onChange = vi.fn();

        render(<ModeSwitch value="build" onChange={onChange} />);

        fireEvent.click(screen.getByRole('button', { name: 'Побудова' }));

        expect(onChange).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Гра' }));

        expect(onChange).toHaveBeenCalledWith('play');
    });

    it('buttons are icon-only', () => {
        render(<ModeSwitch value="play" onChange={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Гра' }).textContent).toBe('');
    });
});
