// @vitest-environment happy-dom
import { useEffect } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SceneLive } from '../SceneLive';

import { SideSheet } from '@/components/ui/side-sheet';
import type { ScenarioPlay } from '@/lib/hooks/scenario';

const audio = vi.hoisted(() => ({
    send: vi.fn(),
    state: null as null | { trackId: string | null; playing: boolean },
}));

const sync = vi.hoisted(() => vi.fn());

vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement }: { placement: string }) => (
        <div data-testid={`dock-${placement}`} />
    ),
}));
vi.mock('@/components/audio/AudioPlayerProvider', () => ({
    AudioPlayerProvider: ({ children }: { children: React.ReactNode }) => (
        <>{children}</>
    ),
}));
vi.mock('@/lib/hooks/audio', () => ({
    usePlayerAudio: () => ({
        state: audio.state,
        dm: { control: { send: audio.send } },
    }),
}));
vi.mock('@/lib/hooks/common', () => ({ useNotify: () => vi.fn() }));

const host = vi.hoisted(() => vi.fn(() => ({})));

vi.mock('@/lib/hooks/show', async () => ({
    useShowKeys: (await import('@/lib/hooks/show/useShowKeys')).useShowKeys,
    useShowAudioHost: host,
    usePusherShowSync: sync,
}));
vi.mock('@/lib/hooks/scenario', async () => {
    const live = await import('@/lib/hooks/scenario/useSceneLive');

    return {
        useScreenChange: (
            await import('@/lib/hooks/scenario/useScreenChange')
        ).useScreenChange,
        useNextRow: live.useNextRow,
        useSharedSound: live.useSharedSound,
    };
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    audio.state = null;
    vi.clearAllMocks();
});

const row = { id: 'r2' };

const playStub = () =>
    ({
        lookup: { show: null },
        nextRow: row,
        showSlide: vi.fn(),
        locateRow: vi.fn(),
        control: { send: vi.fn(async () => true), pending: false },
    }) as unknown as ScenarioPlay;

const press = (code: string, key = code) =>
    window.dispatchEvent(
        new KeyboardEvent('keydown', { code, key, cancelable: true })
    );

const live = (play: ScenarioPlay, playing = true, extra?: React.ReactNode) => (
    <SceneLive campaignId="c" play={play} playing={playing} library={false}>
        {extra}
    </SceneLive>
);

describe('SceneLive', () => {
    it('N shows the next row slide and scrolls to it', () => {
        const play = playStub();

        render(live(play));
        press('KeyN');

        expect(play.showSlide).toHaveBeenCalledWith(row);
        expect(play.locateRow).toHaveBeenCalledWith(row.id);
    });

    it('M pauses playing music and resumes a paused one', () => {
        audio.state = { trackId: 't', playing: true };

        const { rerender } = render(live(playStub()));

        press('KeyM');
        expect(audio.send).toHaveBeenLastCalledWith({ action: 'pause' });

        audio.state = { trackId: 't', playing: false };
        rerender(live(playStub()));
        press('KeyM');
        expect(audio.send).toHaveBeenLastCalledWith({ action: 'resume' });
    });

    it('M does nothing without a track', () => {
        render(live(playStub()));
        press('KeyM');

        expect(audio.send).not.toHaveBeenCalled();
    });

    it('is the only YouTube host and takes the subscription while not playing', () => {
        const view = render(live(playStub()));

        expect(view.getByTestId('dock-standby')).toBeTruthy();
        expect(host).toHaveBeenLastCalledWith(
            expect.objectContaining({ readLibrary: false })
        );
        expect(sync).toHaveBeenLastCalledWith('c', false);

        view.rerender(live(playStub(), false));
        expect(sync).toHaveBeenLastCalledWith('c', true);
    });

    it('keys are off while editing and children are not remounted', () => {
        const mounted = vi.fn();

        const Child = () => {
            useEffect(mounted, []);

            return null;
        };

        const play = playStub();

        const view = render(live(play, true, <Child />));

        view.rerender(live(play, false, <Child />));
        press('KeyN');
        press('ArrowRight', 'ArrowRight');

        expect(play.showSlide).not.toHaveBeenCalled();
        expect(play.control.send).not.toHaveBeenCalled();
        expect(mounted).toHaveBeenCalledOnce();
    });

    it('keys work with a workbench side sheet open', () => {
        const play = playStub();

        render(
            live(
                play,
                true,
                <SideSheet open onOpenChange={() => {}} title="p" workbench />
            )
        );
        press('KeyN');

        expect(play.showSlide).toHaveBeenCalledWith(row);
    });

    it('announces what is on screen in one live region, not on first load', () => {
        const at = (show: object | null, loaded = true) =>
            live({
                ...playStub(),
                loaded,
                lookup: { show },
            } as unknown as ScenarioPlay);

        const slide = (id: string, title: string) => ({
            slide: { id, title },
        });

        const view = render(at(null, false));

        const region = () => view.getByTestId('screen-announcer').textContent;

        view.rerender(at(slide('a', 'Ліс')));
        expect(region()).toBe('');

        view.rerender(at(slide('b', 'Собор')));
        expect(region()).toBe('scenario.play.onScreen: Собор');

        view.rerender(at({ ...slide('b', 'Собор'), curtain: true }));
        expect(region()).toBe('scenario.play.onScreen: show.deckStrip.cover');

        expect(
            view.container.querySelectorAll('[aria-live="polite"]')
        ).toHaveLength(1);
    });

    it('keys are blocked by a modal dialog', () => {
        const play = playStub();

        render(
            live(
                play,
                true,
                <SideSheet open onOpenChange={() => {}} title="p" />
            )
        );
        press('KeyN');

        expect(play.showSlide).not.toHaveBeenCalled();
    });
});
