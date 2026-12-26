// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AudioDock } from '../AudioDock';

import { BattleAudioProvider } from '@/components/battle/audio/BattleAudioProvider';
import { pickOption } from '@/components/ui/__tests__/radix-select';
import { sendBattleAudio } from '@/lib/api/battle-audio';
import { getTracks, updateTrack } from '@/lib/api/tracks';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    audioState,
    campaignTrack,
    fileTrack,
    stubMediaElement,
    youtubeTrack,
} from '@/lib/utils/audio/__tests__/fixtures';
import type { BattleAudioState } from '@/types/media/audio';

vi.mock('@/lib/api/battle-audio', () => ({
    getBattleAudio: vi.fn(() => new Promise(() => undefined)),
    sendBattleAudio: vi.fn(async () => ({ audio: null, clockOffsetMs: 0 })),
}));
vi.mock('@/lib/api/tracks', () => ({
    getTracks: vi.fn(),
    updateTrack: vi.fn(async () => ({})),
}));

const yt = vi.hoisted(() => ({
    needsTap: false,
    failed: false,
    crash: false,
}));

vi.mock('@/lib/hooks/audio/useYoutubeSync', async () => {
    const { useEffect } = await import('react');

    return {
        useYoutubeSync: () => {
            useEffect(() => {
                if (yt.crash)
                    throw new TypeError(
                        "Cannot read properties of null (reading 'src')"
                    );
            });

            return {
                ref: () => undefined,
                needsTap: yt.needsTap,
                failed: yt.failed,
            };
        },
    };
});

const fileState = audioState({
    track: { ...fileTrack, title: 'Бій у таверні' },
});

const ytState = audioState({ trackId: 't2', track: youtubeTrack });

function Screen({
    show = true,
    placement = 'corner',
    collapseOn = null,
    collapseTick = 0,
}: {
    show?: boolean;
    placement?: 'corner' | 'strip';
    collapseOn?: string | null;
    collapseTick?: number;
}) {
    return (
        <BattleAudioProvider>
            {show && (
                <AudioDock
                    placement={placement}
                    collapseOn={collapseOn}
                    collapseTick={collapseTick}
                />
            )}
        </BattleAudioProvider>
    );
}

function dock(opts: {
    isDM?: boolean;
    audio?: BattleAudioState | null;
    placement?: 'corner' | 'strip';
}) {
    const scene = fakeScene({
        isDM: opts.isDM ?? false,
        audio: opts.audio ?? null,
    });

    return render(<Screen placement={opts.placement} />, {
        wrapper: scene.wrapper,
    });
}

function setWide(wide: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: wide && query.includes('min-width'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
}

beforeEach(() => {
    setWide(true);
    localStorage.clear();
    vi.clearAllMocks();
    yt.needsTap = false;
    yt.failed = false;
    yt.crash = false;
    stubMediaElement();
    vi.mocked(getTracks).mockResolvedValue([
        campaignTrack({ title: 'Бій у таверні' }),
        campaignTrack({ id: 't2', ...youtubeTrack, sortOrder: 1 }),
    ]);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('AudioDock standby host with an inline dock', () => {
    const Page = () => (
        <BattleAudioProvider>
            <AudioDock placement="standby" />
            <AudioDock placement="inline" video={false} />
        </BattleAudioProvider>
    );

    const mount = () =>
        render(<Page />, {
            wrapper: fakeScene({ isDM: false, audio: ytState }).wrapper,
        });

    const unlock = (view: ReturnType<typeof mount>) =>
        fireEvent.click(
            view.getByRole('button', { name: 'music.player.unlock' })
        );

    const host = (view: ReturnType<typeof mount>) =>
        view.container.querySelector('[data-youtube-player]')?.closest(
            '[data-battle-audio]'
        );

    it('stays hidden, then surfaces the same player while a tap is needed', () => {
        const view = mount();

        unlock(view);

        const player = view.container.querySelector('[data-youtube-player]');

        expect(host(view)?.className).toBe('sr-only');

        yt.needsTap = true;
        view.rerender(<Page />);

        expect(host(view)?.getAttribute('data-battle-audio')).toBe('standby');
        expect(host(view)?.hasAttribute('inert')).toBe(false);
        expect(
            view.container.querySelectorAll('[data-youtube-player]')
        ).toHaveLength(1);
        expect(view.container.querySelector('[data-youtube-player]')).toBe(
            player
        );
        expect(
            view.getByRole('region', { name: 'music.player.label' }).textContent
        ).toContain('music.player.tapPlayer');

        yt.needsTap = false;
        view.rerender(<Page />);
        expect(host(view)?.className).toBe('sr-only');
    });

    it('reports an unavailable video in the inline dock', () => {
        yt.failed = true;

        const view = mount();

        unlock(view);

        expect(
            view.getByRole('region', { name: 'music.player.label' }).textContent
        ).toContain('music.player.videoUnavailable');
    });
});

describe('AudioDock — гравець', () => {
    it('без треку — нічого', () => {
        const { container } = dock({ audio: null });

        expect(container.querySelector('[data-battle-audio]')).toBeNull();
    });

    it('назва й «Увімкнути звук»; без керування треком', () => {
        const { getByText, getByRole, queryByRole } = dock({
            audio: fileState,
        });

        expect(getByText('Бій у таверні')).toBeTruthy();
        expect(
            getByRole('button', { name: 'music.player.unlock' })
        ).toBeTruthy();
        expect(queryByRole('button', { name: 'music.dm.pause' })).toBeNull();
        expect(queryByRole('list', { name: 'Бібліотека музики' })).toBeNull();
    });

    it('клік «Увімкнути звук» — play у жесті, далі гучність і вимкнення звуку (запамʼятовується)', () => {
        const { getByRole, queryByRole } = dock({ audio: fileState });

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
        expect(
            queryByRole('button', { name: 'music.player.unlock' })
        ).toBeNull();

        fireEvent.change(getByRole('slider', { name: 'music.player.volume' }), {
            target: { value: '0.3' },
        });
        expect(localStorage.getItem('battle-music-volume')).toBe('0.3');

        fireEvent.click(getByRole('button', { name: 'music.player.muteOff' }));
        expect(localStorage.getItem('battle-music-muted')).toBe('on');
    });

    it('YouTube: видимий плеєр 200×200 лише після увімкнення звуку; згорнута панель лишає той самий iframe (звук іде), лише ховає', () => {
        const { container, getByRole, queryByRole } = dock({ audio: ytState });

        expect(container.querySelector('[data-youtube-player]')).toBeNull();

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        const player = container.querySelector<HTMLElement>(
            '[data-youtube-player]'
        );

        expect(player?.style.width).toBe('200px');
        expect(player?.style.height).toBe('200px');

        fireEvent.click(getByRole('button', { name: 'music.player.collapse' }));
        expect(container.querySelector('[data-youtube-player]')).toBe(player);
        expect(
            container.querySelector('[data-audio-panel]')?.className
        ).toContain('sr-only');
        expect(
            queryByRole('region', { name: 'music.player.label' })
        ).toBeNull();

        fireEvent.click(getByRole('button', { name: /music.player.expand/ }));
        expect(container.querySelector('[data-youtube-player]')).toBe(player);
        expect(
            getByRole('region', { name: 'music.player.label' })
        ).toBeTruthy();
    });

    it('телефон: смуга й кут на вузькому екрані стартують згорнутими — чип із назвою треку', () => {
        setWide(false);

        for (const placement of ['strip', 'corner'] as const) {
            const { getByRole, queryByRole, unmount } = dock({
                audio: fileState,
                placement,
            });

            expect(
                getByRole('button', {
                    name: 'music.player.expand {"title":"Бій у таверні"}',
                })
            ).toBeTruthy();
            expect(
                queryByRole('region', { name: 'music.player.label' })
            ).toBeNull();
            unmount();
        }
    });

    it('телефон: у згорнутому чипі є «Увімкнути звук» — розблоковує в тому ж кліку, далі лишається чип', () => {
        setWide(false);

        const { getByRole, queryByRole, container } = dock({
            audio: fileState,
            placement: 'strip',
        });

        expect(
            queryByRole('region', { name: 'music.player.label' })
        ).toBeNull();

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
        expect(container.querySelector('audio')?.getAttribute('src')).toBe(
            'https://s/1.mp3'
        );
        expect(
            queryByRole('button', { name: 'music.player.unlock' })
        ).toBeNull();
        expect(
            getByRole('button', {
                name: 'music.player.expand {"title":"Бій у таверні"}',
            })
        ).toBeTruthy();
    });

    it("один <audio> на сторінку: панель зникає й з'являється (Стоп, лобі → бій, 1024 px) — той самий розблокований елемент", () => {
        const { container, getByRole, rerender } = dock({ audio: fileState });

        const el = container.querySelector('audio');

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));
        rerender(<Screen show={false} />);
        expect(container.querySelector('audio')).toBe(el);

        rerender(<Screen placement="strip" />);
        expect(container.querySelector('audio')).toBe(el);
        expect(el?.getAttribute('src')).toBe('https://s/1.mp3');
    });

    it('play() поза жестом відхилено (NotAllowedError) — знову «Увімкнути звук»', async () => {
        const { getByRole, findByRole } = dock({ audio: fileState });

        const blocked = Object.assign(new Error('blocked'), {
            name: 'NotAllowedError',
        });

        vi.mocked(HTMLMediaElement.prototype.play)
            .mockResolvedValueOnce(undefined)
            .mockRejectedValue(blocked);

        await act(async () =>
            fireEvent.click(
                getByRole('button', { name: 'music.player.unlock' })
            )
        );

        expect(
            await findByRole('button', { name: 'music.player.unlock' })
        ).toBeTruthy();
    });
});

describe('AudioDock — defaultExpanded', () => {
    it('defaultExpanded=false: на широкому екрані кут стартує згорнутим, клік розгортає', () => {
        const scene = fakeScene({ isDM: false, audio: fileState });

        const { container, getByLabelText } = render(
            <BattleAudioProvider>
                <AudioDock placement="corner" defaultExpanded={false} />
            </BattleAudioProvider>,
            { wrapper: scene.wrapper }
        );

        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('collapsed');

        fireEvent.click(getByLabelText(/music.player.expand/));

        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');
    });
});

describe('AudioDock — ДМ', () => {
    it('без треку бачить бібліотеку; клік по треку — play', async () => {
        const { findByRole } = dock({ isDM: true, audio: null });

        fireEvent.click(await findByRole('button', { name: '▶ Епік' }));

        await waitFor(() =>
            expect(sendBattleAudio).toHaveBeenCalledWith('c1', 'b1', {
                action: 'play',
                trackId: 't2',
            })
        );
    });

    it('грає — пауза, наступний, попередній, стоп (кнопки вимкнені, поки команда в дорозі)', async () => {
        const { getByRole } = dock({ isDM: true, audio: fileState });

        const steps: Array<[string, string]> = [
            ['music.dm.pause', 'pause'],
            ['music.dm.next', 'next'],
            ['music.dm.prev', 'prev'],
            ['music.dm.stop', 'stop'],
        ];

        for (const [name, action] of steps) {
            await waitFor(() =>
                expect(
                    (getByRole('button', { name }) as HTMLButtonElement)
                        .disabled
                ).toBe(false)
            );
            fireEvent.click(getByRole('button', { name }));
            await waitFor(() =>
                expect(sendBattleAudio).toHaveBeenLastCalledWith('c1', 'b1', {
                    action,
                })
            );
        }
    });

    it('подвійний клік «Пауза» — одна команда', async () => {
        const { getByRole } = dock({ isDM: true, audio: fileState });

        const pause = getByRole('button', { name: 'music.dm.pause' });

        fireEvent.click(pause);
        fireEvent.click(pause);

        await waitFor(() => expect(sendBattleAudio).toHaveBeenCalledTimes(1));
    });

    it('клік по поточному треку на паузі — play саме цього треку з початку, одна команда', async () => {
        const { findByRole } = dock({
            isDM: true,
            audio: { ...fileState, playing: false, offsetSec: 19.5 },
        });

        fireEvent.click(
            await findByRole('button', {
                name: '♪ Бій у таверні',
                current: true,
            })
        );

        await waitFor(() =>
            expect(sendBattleAudio).toHaveBeenCalledWith('c1', 'b1', {
                action: 'play',
                trackId: 't1',
            })
        );
        expect(sendBattleAudio).toHaveBeenCalledTimes(1);
    });

    it('на паузі кнопка — «Грати» → resume', async () => {
        const { getByRole } = dock({
            isDM: true,
            audio: { ...fileState, playing: false },
        });

        fireEvent.click(getByRole('button', { name: 'music.dm.play' }));

        await waitFor(() =>
            expect(sendBattleAudio).toHaveBeenCalledWith('c1', 'b1', {
                action: 'resume',
            })
        );
    });

    it('подвійний клік по треку плейлиста — одна команда play з цим trackId', async () => {
        const { findByRole } = dock({ isDM: true, audio: fileState });

        const row = await findByRole('button', { name: '▶ Епік' });

        fireEvent.click(row);
        fireEvent.click(row);

        await waitFor(() =>
            expect(sendBattleAudio).toHaveBeenCalledWith('c1', 'b1', {
                action: 'play',
                trackId: 't2',
            })
        );
        expect(sendBattleAudio).toHaveBeenCalledTimes(1);
    });

    it('плейлист: усі треки бібліотеки в її порядку, поточний виділений', async () => {
        const { findByRole } = dock({ isDM: true, audio: fileState });

        const list = await findByRole('list', { name: 'music.playlist.title' });

        await waitFor(() =>
            expect(list.querySelectorAll('li')).toHaveLength(2)
        );
        expect(
            [...list.querySelectorAll('li')].map((li) => li.textContent)
        ).toEqual(['♪ Бій у таверні', '▶ Епік']);
        expect(
            list.querySelector('[aria-current=true]')?.textContent
        ).toContain('Бій у таверні');
    });

    it('плейлист з групами «Раса - Тема»: заголовки груп, пошук, фільтр групи й типу, згортання групи', async () => {
        vi.mocked(getTracks).mockResolvedValue([
            campaignTrack({
                id: 'a',
                title: 'Люди - Тема',
                kind: 'youtube',
                youtubeId: 'aaaaaaaaaaa',
                url: null,
            }),
            campaignTrack({
                id: 'b',
                title: 'Ельфи - Тема',
                kind: 'youtube',
                youtubeId: 'bbbbbbbbbbb',
                url: null,
                sortOrder: 1,
            }),
            campaignTrack({ id: 'c', title: 'Люди - Місто', sortOrder: 2 }),
            campaignTrack({
                id: 'd',
                title: 'Люди - Битва 1',
                kind: 'youtube',
                youtubeId: 'ddddddddddd',
                url: null,
                sortOrder: 3,
            }),
        ]);

        const { findByRole, getByRole, queryByRole, getByText } = dock({
            isDM: true,
            audio: fileState,
        });

        const people = await findByRole('list', { name: 'Люди' });

        expect(
            [...people.querySelectorAll('li')].map((li) => li.textContent)
        ).toEqual(['▶ Тема', '♪ Місто']);
        expect(getByRole('list', { name: 'Ельфи' })).toBeTruthy();
        expect(
            [
                ...getByRole('list', {
                    name: 'music.groups.battle',
                }).querySelectorAll('li'),
            ].map((li) => li.textContent)
        ).toEqual(['▶ Люди - Битва 1']);

        fireEvent.change(
            getByRole('searchbox', { name: 'music.search.label' }),
            { target: { value: 'тема ельфи' } }
        );
        expect(queryByRole('list', { name: 'Люди' })).toBeNull();
        expect(
            getByText('music.playlist.found {"shown":1,"total":4}')
        ).toBeTruthy();

        fireEvent.click(
            getByRole('button', { name: 'music.playlist.resetFilters' })
        );
        await pickOption(
            getByRole('combobox', { name: 'music.playlist.group' }),
            'Люди'
        );
        await pickOption(
            getByRole('combobox', { name: 'music.playlist.kind' }),
            'music.playlist.kinds.file'
        );
        expect(
            [...getByRole('list', { name: 'Люди' }).querySelectorAll('li')].map(
                (li) => li.textContent
            )
        ).toEqual(['♪ Місто']);
        expect(queryByRole('list', { name: 'Ельфи' })).toBeNull();

        fireEvent.click(
            getByRole('button', { name: 'music.playlist.resetFilters' })
        );
        fireEvent.click(getByRole('button', { name: /^Люди/, expanded: true }));
        expect(queryByRole('list', { name: 'Люди' })).toBeNull();
        expect(getByRole('list', { name: 'Ельфи' })).toBeTruthy();
    });

    it('плейлист згортається, і це запамʼятовується на пристрої', async () => {
        const first = dock({ isDM: true, audio: fileState });

        await first.findByRole('list', { name: 'music.playlist.title' });

        fireEvent.click(
            first.getByRole('button', {
                name: 'music.playlist.title',
                expanded: true,
            })
        );
        expect(
            first.queryByRole('list', { name: 'music.playlist.title' })
        ).toBeNull();
        expect(localStorage.getItem('battle-music-playlist')).toBe('off');
        first.unmount();

        const second = dock({ isDM: true, audio: fileState });

        expect(
            second.getByRole('button', {
                name: 'music.playlist.title',
                expanded: false,
            })
        ).toBeTruthy();
        expect(
            second.queryByRole('list', { name: 'music.playlist.title' })
        ).toBeNull();
    });

    it('перейменування: олівець → поле, Enter зберігає назву бібліотеки; команд музики немає', async () => {
        const { findByRole, getByRole, queryByRole } = dock({
            isDM: true,
            audio: fileState,
        });

        fireEvent.click(
            await findByRole('button', {
                name: 'music.playlist.renameLabel {"title":"Епік"}',
            })
        );

        const input = getByRole('textbox', { name: 'music.list.titleNewName' });

        fireEvent.change(input, { target: { value: '  Фінальна битва ' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        await waitFor(() =>
            expect(updateTrack).toHaveBeenCalledWith('c1', 't2', {
                title: 'Фінальна битва',
            })
        );
        expect(updateTrack).toHaveBeenCalledTimes(1);
        expect(
            queryByRole('textbox', { name: 'music.list.titleNewName' })
        ).toBeNull();
        expect(sendBattleAudio).not.toHaveBeenCalled();
    });

    it('перейменування: Esc скасовує, порожня назва не зберігається, blur зберігає', async () => {
        const { findByRole, getByRole } = dock({
            isDM: true,
            audio: fileState,
        });

        fireEvent.click(
            await findByRole('button', {
                name: 'music.playlist.renameLabel {"title":"Епік"}',
            })
        );
        fireEvent.change(
            getByRole('textbox', { name: 'music.list.titleNewName' }),
            { target: { value: 'Інша' } }
        );
        fireEvent.keyDown(
            getByRole('textbox', { name: 'music.list.titleNewName' }),
            { key: 'Escape' }
        );

        fireEvent.click(
            getByRole('button', {
                name: 'music.playlist.renameLabel {"title":"Епік"}',
            })
        );
        fireEvent.change(
            getByRole('textbox', { name: 'music.list.titleNewName' }),
            { target: { value: '   ' } }
        );
        fireEvent.keyDown(
            getByRole('textbox', { name: 'music.list.titleNewName' }),
            { key: 'Enter' }
        );
        expect(updateTrack).not.toHaveBeenCalled();

        fireEvent.click(
            getByRole('button', {
                name: 'music.playlist.renameLabel {"title":"Епік"}',
            })
        );
        fireEvent.change(
            getByRole('textbox', { name: 'music.list.titleNewName' }),
            { target: { value: 'Буря' } }
        );
        fireEvent.blur(
            getByRole('textbox', { name: 'music.list.titleNewName' })
        );

        await waitFor(() =>
            expect(updateTrack).toHaveBeenCalledWith('c1', 't2', {
                title: 'Буря',
            })
        );
        expect(updateTrack).toHaveBeenCalledTimes(1);
    });
});

describe('AudioDock — плейлист лише для ДМ', () => {
    it('гравець не бачить плейлиста й олівців', () => {
        const { queryByRole } = dock({ audio: fileState });

        expect(
            queryByRole('button', { name: 'music.playlist.title' })
        ).toBeNull();
        expect(
            queryByRole('list', { name: 'music.playlist.title' })
        ).toBeNull();
        expect(
            queryByRole('button', { name: /music.playlist.renameLabel/ })
        ).toBeNull();
        expect(getTracks).not.toHaveBeenCalled();
    });
});

describe('AudioDock — перемикач «Відео»', () => {
    it('лише для YouTube-треку', () => {
        const { queryByRole } = dock({ audio: fileState });

        expect(
            queryByRole('button', { name: 'music.player.video' })
        ).toBeNull();
    });

    it('ховає лише відео: iframe той самий, панель і звук лишаються; запамʼятовується', () => {
        const { container, getByRole } = dock({ audio: ytState });

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        const player = container.querySelector<HTMLElement>(
            '[data-youtube-player]'
        );

        const toggle = getByRole('button', {
            name: 'music.player.video',
            pressed: true,
        });

        fireEvent.click(toggle);

        expect(container.querySelector('[data-youtube-player]')).toBe(player);
        expect(
            container.querySelector('[data-youtube-video]')?.className
        ).toContain('sr-only');
        expect(
            getByRole('region', { name: 'music.player.label' })
        ).toBeTruthy();
        expect(
            getByRole('slider', { name: 'music.player.volume' })
        ).toBeTruthy();
        expect(
            getByRole('button', { name: 'music.player.video', pressed: false })
        ).toBeTruthy();
        expect(localStorage.getItem('battle-music-video')).toBe('off');
        expect(sendBattleAudio).not.toHaveBeenCalled();
        expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();

        fireEvent.click(
            getByRole('button', { name: 'music.player.video', pressed: false })
        );
        expect(
            container.querySelector('[data-youtube-video]')?.className
        ).not.toContain('sr-only');
        expect(player?.style.width).toBe('200px');
    });

    it('iOS просить дотик до ▶ — відео показується, а згорнута панель на телефоні розгортається', () => {
        setWide(false);
        localStorage.setItem('battle-music-video', 'off');

        const { container, getByRole, rerender } = dock({
            audio: ytState,
            placement: 'strip',
        });

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('collapsed');

        yt.needsTap = true;
        rerender(<Screen placement="strip" />);

        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');
        expect(
            container
                .querySelector('[data-youtube-video]')
                ?.getAttribute('data-youtube-video')
        ).toBe('shown');
    });
});

describe('AudioDock — розташування', () => {
    it('телефон: згорнутий чип зліва під ініціативою', () => {
        setWide(false);

        const { container } = dock({ audio: fileState, placement: 'strip' });

        const layer = container.querySelector('[data-battle-audio=strip]');

        expect(layer?.className).toContain('inset-x-2');
        expect(layer?.className).toContain('items-start');
        expect(layer?.className).toContain('justify-start');
    });

    it('телефон: розгорнута панель обмежена за висотою й гортається, заголовок із «Відео» і «Згорнути» липкий', () => {
        setWide(false);

        const { getByRole, container } = dock({
            isDM: true,
            audio: ytState,
            placement: 'strip',
        });

        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Епік"}',
            })
        );

        const panel = getByRole('region', { name: 'music.player.label' });

        expect(panel.className).toContain('max-h-[50dvh]');
        expect(panel.className).toContain('overflow-y-auto');
        expect(
            container.querySelector('[data-audio-panel]')?.className
        ).toContain('min-h-0');

        const header = panel.querySelector(
            '[data-audio-header]'
        ) as HTMLElement;

        expect(header.className).toContain('sticky');
        expect(
            header.contains(
                getByRole('button', { name: 'music.player.collapse' })
            )
        ).toBe(true);
        expect(
            header.contains(getByRole('button', { name: 'music.player.video' }))
        ).toBe(true);
    });

    it('кут (desktop): висота панелі не обмежена, заголовок звичайний', () => {
        const { getByRole } = dock({ audio: fileState });

        const panel = getByRole('region', { name: 'music.player.label' });

        expect(panel.className).not.toContain('max-h-[50dvh]');
        expect(
            panel.querySelector('[data-audio-header]')?.className
        ).not.toContain('sticky');
    });

    it('телефон: початок свого ходу згортає панель, але <audio> і YouTube-iframe лишаються (звук іде)', () => {
        setWide(false);

        const { container, getByRole, rerender } = render(
            <Screen placement="strip" />,
            { wrapper: fakeScene({ audio: ytState }).wrapper }
        );

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));
        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Епік"}',
            })
        );
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');

        const audio = container.querySelector('audio');

        const player = container.querySelector('[data-youtube-player]');

        rerender(<Screen placement="strip" collapseOn="h1-1-n" />);

        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('collapsed');
        expect(container.querySelector('audio')).toBe(audio);
        expect(container.querySelector('[data-youtube-player]')).toBe(player);

        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Епік"}',
            })
        );
        rerender(<Screen placement="strip" collapseOn="h1-1-n" />);
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');

        rerender(<Screen placement="strip" collapseOn={null} />);
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');

        rerender(<Screen placement="strip" collapseOn="h1-2-n" />);
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('collapsed');
    });

    it('телефон: розгорнуте вікно ходу (collapseTick) згортає панель; <audio> і iframe лишаються, користувач може розгорнути знову', () => {
        setWide(false);

        const { container, getByRole, rerender } = render(
            <Screen placement="strip" />,
            { wrapper: fakeScene({ audio: ytState }).wrapper }
        );

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));
        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Епік"}',
            })
        );

        const audio = container.querySelector('audio');

        const player = container.querySelector('[data-youtube-player]');

        rerender(<Screen placement="strip" collapseTick={1} />);

        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('collapsed');
        expect(container.querySelector('audio')).toBe(audio);
        expect(container.querySelector('[data-youtube-player]')).toBe(player);

        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Епік"}',
            })
        );
        rerender(<Screen placement="strip" collapseTick={1} />);
        expect(
            container
                .querySelector('[data-audio-panel]')
                ?.getAttribute('data-audio-panel')
        ).toBe('open');
    });

    it('телефон: шар дока z-40 — над списком (z-0) і жетонами, під діалогами й тостами (z-50)', () => {
        setWide(false);

        const { container } = dock({ audio: fileState, placement: 'strip' });

        expect(
            container.querySelector('[data-battle-audio=strip]')?.className
        ).toContain('z-40');
    });

    it('кут: сам не fixed — позицію дає CornerStack', () => {
        const { container } = dock({ audio: fileState });

        expect(
            container.querySelector('[data-battle-audio=corner]')?.className
        ).not.toContain('fixed');
    });
});

describe('BattleAudioDock — збій YouTube-плеєра', () => {
    it('помилка плеєра лишається в доку: назва треку на місці, «Перезапустити» монтує плеєр знову', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        yt.crash = true;

        const { container, getByRole, getByText } = dock({ audio: ytState });

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        expect(getByRole('alert').textContent).toContain(
            'music.player.failedTitle'
        );
        expect(getByText(youtubeTrack.title)).toBeTruthy();
        expect(container.querySelector('[data-youtube-player]')).toBeNull();

        yt.crash = false;
        fireEvent.click(
            getByRole('button', { name: 'music.player.restartLabel' })
        );

        expect(container.querySelector('[data-youtube-player]')).not.toBeNull();
    });
});

describe('AudioDock — bar and hidden placements', () => {
    const mountWith = (children: React.ReactNode, audio: BattleAudioState) =>
        render(<BattleAudioProvider>{children}</BattleAudioProvider>, {
            wrapper: fakeScene({ isDM: false, audio }).wrapper,
        });

    it('bar starts collapsed on wide screens and the chip toggles the panel', () => {
        const { container, getByRole } = mountWith(
            <AudioDock placement="bar" />,
            fileState
        );

        const panel = () => container.querySelector('[data-audio-panel]');

        expect(panel()?.getAttribute('data-audio-panel')).toBe('collapsed');
        expect(getByRole('button', { name: 'music.player.unlock' })).toBeTruthy();

        fireEvent.click(
            getByRole('button', {
                name: 'music.player.expand {"title":"Бій у таверні"}',
            })
        );

        expect(panel()?.getAttribute('data-audio-panel')).toBe('open');

        fireEvent.click(getByRole('button', { name: 'music.player.collapse' }));

        expect(panel()?.getAttribute('data-audio-panel')).toBe('collapsed');
    });

    it('hidden hosts the only YouTube player when the visible dock opts out of video', () => {
        const { container, getByRole } = mountWith(
            <>
                <AudioDock placement="bar" video={false} />
                <AudioDock placement="hidden" />
            </>,
            ytState
        );

        fireEvent.click(getByRole('button', { name: 'music.player.unlock' }));

        const players = container.querySelectorAll('[data-youtube-player]');

        expect(players).toHaveLength(1);
        expect(players[0].closest('[data-battle-audio]')?.getAttribute('data-battle-audio')).toBe('hidden');
    });

    it('inline dock without its own player and unlock shows neither a Video toggle nor an unlock button', () => {
        const { queryByRole } = mountWith(
            <AudioDock placement="inline" video={false} unlock={false} />,
            ytState
        );

        expect(queryByRole('button', { name: 'music.player.video' })).toBeNull();
        expect(queryByRole('button', { name: 'music.player.unlock' })).toBeNull();
    });
});
