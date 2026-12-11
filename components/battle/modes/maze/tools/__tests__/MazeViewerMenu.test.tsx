// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MazeViewerMenu } from '../MazeViewerMenu';

import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const heroes = [
    { id: 'h1', name: 'Aria' },
    { id: 'h2', name: 'Borin' },
] as never;

describe('MazeViewerMenu', () => {
    it('is an icon button that lists Off and heroes, picking one sets it', () => {
        const set = vi.fn();

        render(<IntlWrapper><MazeViewerMenu asHero={{ id: null, set } as never} heroes={heroes} /></IntlWrapper>);

        const trigger = screen.getByRole('button', { name: 'Очима гравця' });

        expect(trigger.getAttribute('aria-pressed')).toBe('false');
        expect(screen.queryByRole('combobox')).toBeNull();

        fireEvent.click(trigger);
        fireEvent.click(screen.getByRole('button', { name: 'Borin' }));

        expect(set).toHaveBeenCalledWith('h2');
    });

    it('active hero highlights the button; Off clears', () => {
        const set = vi.fn();

        render(<IntlWrapper><MazeViewerMenu asHero={{ id: 'h1', set } as never} heroes={heroes} /></IntlWrapper>);

        const trigger = screen.getByRole('button', { name: 'Очима гравця' });

        expect(trigger.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(trigger);
        fireEvent.click(screen.getByRole('button', { name: 'Вимкнено' }));

        expect(set).toHaveBeenCalledWith(null);
    });
});
