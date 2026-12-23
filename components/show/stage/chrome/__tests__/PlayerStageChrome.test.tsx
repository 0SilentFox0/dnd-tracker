// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerStageChrome } from '../PlayerStageChrome';

import { type CallControls, CallControlsContext } from '@/lib/hooks/call';

vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement }: { placement: string }) => (
        <div data-testid={`audio-dock-${placement}`} />
    ),
}));

const audio = vi.hoisted(() => ({
    value: {
        state: null as { track: object } | null,
        sound: { unlocked: false, unlock: () => undefined, failed: false },
    },
}));

vi.mock('@/lib/hooks/audio', () => ({ usePlayerAudio: () => audio.value }));

vi.mock('@/lib/hooks/soundboard', () => ({ unlockSoundboard: () => undefined }));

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

const hostMode = { mode: 'host' as const, toggle: vi.fn() };

const mount = (isDM: boolean, enabled = false, wide = true) =>
    render(
        <PlayerStageChrome
            campaignId="c1"
            isDM={isDM}
            playerView={{ ...playerView, enabled }}
            hostMode={wide ? hostMode : undefined}
            onIdleChange={onIdleChange}
        />
    );

const chrome = () => document.querySelector('[data-show-chrome]')!;

beforeEach(() => {
    vi.useFakeTimers();
    onIdleChange.mockClear();
    audio.value.state = null;
    audio.value.sound.unlocked = false;
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const idle = () => act(() => void vi.advanceTimersByTime(3000));

describe('PlayerStageChrome', () => {
    it('player sees exit tile, the sound bar once and dice, no badge', () => {
        mount(false);

        expect(
            screen.getByRole('link', { name: 'show.exit' }).getAttribute('href')
        ).toBe('/campaigns/c1');
        expect(screen.getAllByTestId('audio-dock-bar')).toHaveLength(1);
        expect(screen.queryByText('show.modeBadge')).toBeNull();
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

    it('DM gets no visible music dock, only the hidden YouTube host', () => {
        mount(true);

        expect(screen.queryByTestId('audio-dock-bar')).toBeNull();
        expect(screen.queryByTestId('audio-dock-corner')).toBeNull();
        expect(screen.getByTestId('audio-dock-hidden')).toBeTruthy();
    });

    it('DM rail toggle shows only when wide', () => {
        mount(true);

        expect(screen.getByRole('button', { name: 'show.rail.hide' })).toBeTruthy();

        cleanup();
        mount(true, false, false);

        expect(screen.queryByRole('button', { name: 'show.rail.hide' })).toBeNull();
    });

    it('both chrome groups are framed strips of the same height', () => {
        mount(false);

        const strips = chrome().querySelectorAll('.hud-frame-panel');

        expect(strips).toHaveLength(2);
        strips.forEach((s) => expect(s.className).toContain('h-11'));
    });

    it('locked sound with a track keeps a sound tile while the chrome is idle', () => {
        audio.value.state = { track: {} };
        mount(false);
        idle();

        expect(chrome().getAttribute('data-hidden')).toBe('true');
        expect(
            document
                .querySelector('[data-show-sound-hint] button')
                ?.getAttribute('aria-label')
        ).toBe('music.player.unlock');

        audio.value.sound.unlocked = true;
        cleanup();
        mount(false);
        idle();

        expect(document.querySelector('[data-show-sound-hint]')).toBeNull();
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

    it('shows the call tile in the corner strip only when voice is available', () => {
        mount(false);

        expect(screen.queryByRole('button', { name: /call\.tile/ })).toBeNull();

        cleanup();

        render(
            <CallControlsContext.Provider
                value={
                    {
                        availability: {
                            configured: true,
                            voice: true,
                            video: false,
                        },
                        status: 'idle',
                    } as CallControls
                }
            >
                <PlayerStageChrome
                    campaignId="c1"
                    isDM={false}
                    playerView={playerView}
                />
            </CallControlsContext.Provider>
        );

        expect(screen.getByRole('button', { name: /call\.tile/ })).toBeTruthy();
    });

    it('leaving while hidden reports the chrome as visible and drops the timer', () => {
        const { unmount } = mount(false);

        act(() => void vi.advanceTimersByTime(3100));
        expect(onIdleChange).toHaveBeenLastCalledWith(true);

        unmount();
        expect(onIdleChange).toHaveBeenLastCalledWith(false);
        expect(vi.getTimerCount()).toBe(0);
    });
});
