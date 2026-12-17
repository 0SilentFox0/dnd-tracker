// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ShowPageClient } from '../page-client';

const send = vi.fn();

const keys = vi.fn();

const host = vi.fn();

const extras = vi.hoisted(() => ({
    current: {} as Record<string, () => void>,
}));

const stage = vi.fn();

const desk = vi.hoisted(() => ({
    current: {} as Record<string, unknown>,
}));

const inertDesk = (dm: boolean) => ({
    stage: undefined,
    surface: null,
    bar: dm ? { marker: 'bar' } : undefined,
    panel: dm ? { marker: 'panel' } : undefined,
    keys: dm ? { KeyL: () => undefined } : {},
    onEphemeral: () => undefined,
});

vi.mock('@/lib/hooks/show', async () => ({
    ...(await import('@/lib/hooks/show/useShowHostMode')),
    usePusherShowSync: () => undefined,
    useShowState: () => ({
        show: { slide: null, battle: { id: 'b1', name: 'Бій' } },
    }),
    useShowControl: () => ({ send, pending: false }),
    useShowLiveDesk: (o: { dm: boolean }) => ({
        ...inertDesk(o.dm),
        ...desk.current,
    }),
    useShowKeys: (c: unknown, extra: unknown) => {
        extras.current = extra as Record<string, () => void>;

        keys(c);
    },
    useShowAudioHost: (a: unknown) => {
        host(a);

        return {};
    },
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));

vi.mock('@/components/audio/AudioPlayerProvider', () => ({
    AudioPlayerProvider: ({ children }: { children: React.ReactNode }) => (
        <>{children}</>
    ),
}));

vi.mock('@/lib/hooks/audio', async (orig) => ({
    ...(await orig<object>()),
    usePlayerAudio: () => ({
        state: { track: { title: 'Track' } },
        sound: { unlocked: true, unlock: () => undefined, failed: false },
    }),
}));

vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: (p: { placement: string }) => (
        <div data-testid={p.placement === 'hidden' ? 'yt-host' : 'audio-dock'} />
    ),
}));

vi.mock('@/components/dice/DiceRoller', () => ({
    DiceRoller: () => <div data-testid="dice-roller" />,
}));

vi.mock('@/components/show/stage/FullscreenButton', () => ({
    FullscreenButton: () => <button type="button">fullscreen</button>,
}));

vi.mock('@/components/show/stage/rail/ShowControlBar', () => ({
    ShowControlBar: (p: {
        compact?: boolean;
        onOpenPanel?: () => void;
        live?: unknown;
    }) => (
        <div
            data-show-console
            data-testid="control-bar"
            data-compact={!!p.compact}
            data-live={!!p.live}
        >
            <button type="button" onClick={p.onOpenPanel}>
                console
            </button>
        </div>
    ),
}));

vi.mock('@/components/show/stage/rail/ShowControlRail', () => ({
    ShowControlRail: (p: { layout: string; live?: unknown }) => (
        <div data-testid={`rail-${p.layout}`} data-live={!!p.live} />
    ),
}));

vi.mock('@/components/show/stage/ShowBattleCall', () => ({
    ShowBattleCall: () => <span>battle</span>,
}));

vi.mock('@/components/show/stage/ShowStage', () => ({
    ShowStage: (p: object) => {
        stage(p);

        return <div data-testid="stage" />;
    },
}));

const media = vi.hoisted(() => ({ wide: true }));

const mount = (isDM = true) =>
    render(<ShowPageClient campaignId="c1" isDM={isDM} userId="u1" />);

const press = (code: string, key = code) =>
    act(() => void fireEvent.keyDown(window, { code, key }));

beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    media.wide = true;
    vi.stubGlobal(
        'matchMedia',
        (q: string) =>
            ({
                matches: q.includes('1280') && media.wide,
                media: q,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList
    );
    desk.current = {};
    [send, keys, host, stage].forEach((m) => m.mockClear());
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('ShowPageClient host console', () => {
    it('wide DM: aside with rail and the bar', () => {
        const { container } = mount();

        expect(container.querySelector('aside[data-show-console]')).toBeTruthy();
        expect(screen.getByTestId('rail-rail')).toBeTruthy();
        expect(screen.getByTestId('control-bar').dataset.compact).toBe('false');
        expect(screen.queryByTestId('audio-dock')).toBeNull();
    });

    it('layout fills the viewport under the shell header, aside is a framed panel', () => {
        const { container } = mount();

        const layout = container.querySelector('[data-show-layout]')!;

        expect(layout.className).toContain('--shell-header-h');
        expect(layout.className).not.toContain('--app-header-h');
        expect(layout.className).toContain('grid-rows-[minmax(0,1fr)]');
        expect(container.querySelector('aside')!.className).toContain(
            'hud-frame-panel'
        );
    });

    it('narrow DM: compact bar, the console button opens the sheet', () => {
        media.wide = false;

        const { container } = mount();

        expect(container.querySelector('aside')).toBeNull();
        expect(screen.getByTestId('control-bar').dataset.compact).toBe('true');
        expect(screen.queryByTestId('rail-sheet')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'console' }));

        expect(screen.getByTestId('rail-sheet')).toBeTruthy();
    });

    it('H hides the console and stores clean mode', () => {
        mount();

        act(() => extras.current.KeyH());

        expect(screen.queryByTestId('control-bar')).toBeNull();
        expect(window.localStorage.getItem('show-host-mode')).toContain('clean');
    });

    it('players and the DM in player view get no console', () => {
        const { container, unmount } = mount(false);

        expect(container.querySelector('[data-show-console]')).toBeNull();

        unmount();
        mount();
        fireEvent.click(
            screen.getByRole('button', { name: 'show.playerView.off' })
        );

        expect(document.querySelector('[data-show-console]')).toBeNull();
    });
});

describe('ShowPageClient live desk', () => {
    it('DM: the bar and the rail get the live models, desk keys join KeyH', () => {
        mount();

        expect(screen.getByTestId('control-bar').dataset.live).toBe('true');
        expect(screen.getByTestId('rail-rail').dataset.live).toBe('true');
        expect(Object.keys(extras.current)).toEqual(
            expect.arrayContaining(['KeyH', 'KeyL'])
        );
    });

    it('a player render has no live bar or panel and no stage live', () => {
        mount(false);

        expect(screen.queryByTestId('control-bar')).toBeNull();
        expect(stage).toHaveBeenLastCalledWith(
            expect.objectContaining({ live: undefined })
        );
    });

    it('passes the stage live model with the ink surface when there is one', () => {
        desk.current = {
            stage: { stored: [], ephemeral: [], strike: null },
            surface: { begin: vi.fn(), move: vi.fn(), end: vi.fn() },
        };

        mount();

        const { live } = stage.mock.lastCall?.[0] as {
            live: { surface: unknown; stored: unknown[] };
        };

        expect(live.stored).toEqual([]);
        expect(live.surface).toBeTruthy();
    });
});

describe('ShowPageClient player view', () => {
    it('режим вимкнено: пульт є, кубиків немає, ключі й аудіо як у DM', () => {
        mount();

        expect(screen.getByTestId('control-bar')).toBeTruthy();
        expect(screen.queryByTestId('dice-roller')).toBeNull();
        expect(keys).toHaveBeenLastCalledWith(
            expect.objectContaining({ send })
        );
        expect(host).toHaveBeenLastCalledWith(
            expect.objectContaining({ isDM: true })
        );
        expect(stage).toHaveBeenLastCalledWith(
            expect.objectContaining({ isDM: true, readOnly: false })
        );
    });

    it('перемикач є в обох станах і вмикає режим', () => {
        mount();

        fireEvent.click(
            screen.getByRole('button', { name: 'show.playerView.off' })
        );

        expect(
            screen
                .getByRole('button', { name: 'show.playerView.on' })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('режим увімкнено: без панелі, DM-аудіо, ключів, кубиків; сцена readOnly', () => {
        mount();
        fireEvent.click(
            screen.getByRole('button', { name: 'show.playerView.off' })
        );

        expect(screen.queryByTestId('control-bar')).toBeNull();
        expect(screen.queryByTestId('dice-roller')).toBeNull();
        expect(keys).toHaveBeenLastCalledWith(null);
        expect(host).toHaveBeenLastCalledWith(
            expect.objectContaining({ isDM: false })
        );
        expect(stage).toHaveBeenLastCalledWith(
            expect.objectContaining({ isDM: false, readOnly: true })
        );
        expect(screen.getByTestId('audio-dock')).toBeTruthy();
    });

    it('режим увімкнено: кнопки лише з allow-list', () => {
        mount();
        fireEvent.click(
            screen.getByRole('button', { name: 'show.playerView.off' })
        );

        const names = screen
            .getAllByRole('button')
            .map((b) => b.getAttribute('aria-label') ?? b.textContent);

        expect(names.sort()).toEqual(['fullscreen', 'show.playerView.on']);
        expect(send).not.toHaveBeenCalled();
    });

    it('P перемикає режим', () => {
        mount();

        press('KeyP', 'p');

        expect(screen.queryByTestId('control-bar')).toBeNull();

        press('KeyP', 'p');

        expect(screen.getByTestId('control-bar')).toBeTruthy();
    });

    it('не DM: перемикача немає, P нічого не робить, кубики є', () => {
        mount(false);

        expect(
            screen.queryByRole('button', { name: /show\.playerView/ })
        ).toBeNull();
        expect(screen.getByTestId('dice-roller')).toBeTruthy();

        press('KeyP', 'p');

        expect(screen.queryByTestId('control-bar')).toBeNull();
        expect(stage).toHaveBeenLastCalledWith(
            expect.objectContaining({ isDM: false, readOnly: false })
        );
        expect(keys).toHaveBeenLastCalledWith(null);
    });

    it('immersive marker is server-rendered for players only', () => {
        const { container, unmount } = mount(false);

        expect(container.querySelector('[data-immersive-stage]')).toBeTruthy();

        unmount();

        const dm = mount(true);

        expect(dm.container.querySelector('[data-immersive-stage]')).toBeNull();
    });
});
