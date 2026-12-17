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
        const bar = setup({ mode: 'marker' });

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
        setup({ available: false, mode: 'marker' });

        for (const n of ['laser.name', 'marker.name', 'colors.ember', 'clear.name'])
            expect(btn(n).disabled).toBe(true);
    });

    it('swatches show only while the marker is active', () => {
        setup();

        expect(screen.queryByRole('button', { name: 'colors.gold' })).toBeNull();
        cleanup();

        setup({ mode: 'laser' });

        expect(screen.queryByRole('button', { name: 'colors.gold' })).toBeNull();
        cleanup();

        setup({ mode: 'marker' });

        expect(
            document.querySelectorAll('[data-ink-swatches] button')
        ).toHaveLength(3);
    });

    it('is a framed toolbar with hotkeys on the tool tiles', () => {
        setup();

        const toolbar = screen.getByRole('toolbar', { name: 'label' });

        expect(toolbar.className).toContain('hud-frame-panel');
        expect(btn('laser.name').textContent).toContain('L');
        expect(btn('marker.name').textContent).toContain('M');
        expect(btn('clear.name').textContent).toContain('X');
    });
});
