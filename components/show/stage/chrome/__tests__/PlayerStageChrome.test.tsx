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

vi.mock('@/components/show/stage/FullscreenButton', () => ({
    FullscreenButton: () => <button type="button">fullscreen</button>,
}));

const playerView = { enabled: false, toggle: vi.fn() };

const mount = (isDM: boolean, enabled = false) =>
    render(
        <div data-show-stage-host>
            <PlayerStageChrome
                campaignId="c1"
                isDM={isDM}
                playerView={{ ...playerView, enabled }}
            />
        </div>
    );

const chrome = () => document.querySelector('[data-show-chrome]')!;

beforeEach(() => vi.useFakeTimers());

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
        const { container } = mount(false);

        expect(chrome().getAttribute('data-hidden')).toBeNull();

        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');
        expect(
            container.querySelector('[data-show-stage-host]')!.hasAttribute('data-idle')
        ).toBe(true);

        act(() => void window.dispatchEvent(new Event('pointermove')));

        expect(chrome().getAttribute('data-hidden')).toBeNull();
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

    it('does not pass a fullscreen target (document fullscreen)', () => {
        mount(false);

        expect(screen.getByText('fullscreen')).toBeTruthy();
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
