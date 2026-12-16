// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerStageChrome } from '../PlayerStageChrome';

vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: () => <div data-testid="audio-dock" />,
}));

vi.mock('@/components/dice/DiceRoller', () => ({
    DiceRoller: ({ onActiveChange }: { onActiveChange?: (a: boolean) => void }) => (
        <div data-testid="dice-roller">
            <button type="button" onClick={() => onActiveChange?.(true)}>
                dice-open
            </button>
            <button type="button" onClick={() => onActiveChange?.(false)}>
                dice-close
            </button>
        </div>
    ),
}));

const playerView = { enabled: false, toggle: vi.fn() };

const onIdleChange = vi.fn();

const mount = (isDM: boolean, enabled = false) =>
    render(
        <PlayerStageChrome
            campaignId="c1"
            isDM={isDM}
            playerView={{ ...playerView, enabled }}
            onIdleChange={onIdleChange}
        />
    );

const chrome = () => document.querySelector('[data-show-chrome]')!;

beforeEach(() => {
    vi.useFakeTimers();
    onIdleChange.mockClear();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const idle = () => act(() => void vi.advanceTimersByTime(3000));

describe('PlayerStageChrome', () => {
    it('player sees exit link, badge and dice', () => {
        mount(false);

        expect(
            screen.getByRole('link', { name: 'show.exit' }).getAttribute('href')
        ).toBe('/campaigns/c1');
        expect(screen.getByText('show.modeBadge')).toBeTruthy();
        expect(screen.getByTestId('dice-roller')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /playerView/ })).toBeNull();
    });

    it('DM sees the player view toggle and no player-only items', () => {
        mount(true);

        expect(
            screen.getByRole('button', { name: 'show.playerView.off' })
        ).toBeTruthy();
        expect(screen.queryByTestId('dice-roller')).toBeNull();
        expect(screen.queryByRole('link')).toBeNull();
    });

    it('player chrome hides after idle and returns on activity', () => {
        mount(false);

        expect(chrome().getAttribute('data-hidden')).toBeNull();

        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');
        expect(onIdleChange).toHaveBeenLastCalledWith(true);

        act(() => void window.dispatchEvent(new Event('pointermove')));

        expect(chrome().getAttribute('data-hidden')).toBeNull();
        expect(onIdleChange).toHaveBeenLastCalledWith(false);
    });

    it('hidden chrome keeps a hit guard that wakes it and is gone afterwards', () => {
        mount(false);

        expect(document.querySelector('[data-show-chrome-guard]')).toBeNull();

        idle();

        const guard = document.querySelector('[data-show-chrome-guard]')!;

        expect(guard).toBeTruthy();

        fireEvent.pointerDown(guard);

        expect(chrome().getAttribute('data-hidden')).toBeNull();
        expect(document.querySelector('[data-show-chrome-guard]')).toBeNull();
    });

    it('pointer focus does not pin the chrome', () => {
        mount(false);

        const link = screen.getByRole('link', { name: 'show.exit' });

        vi.spyOn(link, 'matches').mockReturnValue(false);
        fireEvent.focus(link);
        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');
    });

    it('keyboard focus pins the chrome', () => {
        mount(false);

        const link = screen.getByRole('link', { name: 'show.exit' });

        vi.spyOn(link, 'matches').mockReturnValue(true);
        fireEvent.focus(link);
        idle();

        expect(chrome().getAttribute('data-hidden')).toBeNull();
    });

    it('stays visible while the dice panel is active', () => {
        mount(false);

        fireEvent.click(screen.getByText('dice-open'));
        idle();

        expect(chrome().getAttribute('data-hidden')).toBeNull();

        fireEvent.click(screen.getByText('dice-close'));
        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');
    });

    it('fullscreen button targets the whole document', () => {
        const request = vi.fn(() => Promise.resolve());

        Object.defineProperty(document, 'fullscreenEnabled', {
            value: true,
            configurable: true,
        });
        Object.defineProperty(document.documentElement, 'requestFullscreen', {
            value: request,
            configurable: true,
        });
        mount(false);

        fireEvent.click(screen.getByRole('button', { name: 'show.fullscreen.enter' }));

        expect(request).toHaveBeenCalledOnce();

        Reflect.deleteProperty(document, 'fullscreenEnabled');
        Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
    });

    it('DM in player view auto-hides, effective DM never does', () => {
        mount(true, true);

        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');

        cleanup();
        mount(true, false);
        idle();

        expect(chrome().getAttribute('data-hidden')).toBeNull();
    });
});
