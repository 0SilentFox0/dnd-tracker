// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LiveInkBar } from '../LiveInkBar';

import type { LiveInkBarModel } from '@/lib/hooks/show';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

afterEach(cleanup);

const setup = (over: Partial<LiveInkBarModel> = {}) => {
    const bar: LiveInkBarModel = {
        mode: null,
        color: 'gold',
        hasInk: true,
        available: true,
        setMode: vi.fn(),
        setColor: vi.fn(),
        clear: vi.fn(),
        ...over,
    };

    render(<LiveInkBar bar={bar} />);

    return bar;
};

const btn = (name: string) =>
    screen.getByRole('button', { name }) as HTMLButtonElement;

describe('LiveInkBar', () => {
    it('marks the active tool and switches it off on a second click', () => {
        const bar = setup({ mode: 'laser' });

        expect(btn('laser.name').getAttribute('aria-pressed')).toBe('true');
        expect(btn('marker.name').getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(btn('laser.name'));

        expect(bar.setMode).toHaveBeenCalledWith(null);

        fireEvent.click(btn('marker.name'));

        expect(bar.setMode).toHaveBeenCalledWith('marker');
    });

    it('picks colours', () => {
        const bar = setup();

        fireEvent.click(btn('colors.azure'));

        expect(bar.setColor).toHaveBeenCalledWith('azure');
        expect(btn('colors.gold').getAttribute('aria-pressed')).toBe('true');
    });

    it('clear is disabled without ink and works with it', () => {
        setup({ hasInk: false });

        expect(btn('clear.name').disabled).toBe(true);
        cleanup();

        const bar = setup();

        fireEvent.click(btn('clear.name'));

        expect(bar.clear).toHaveBeenCalled();
    });

    it('disables every tool when unavailable', () => {
        setup({ available: false });

        for (const n of ['laser.name', 'marker.name', 'colors.ember', 'clear.name'])
            expect(btn(n).disabled).toBe(true);
    });
});
