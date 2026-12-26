// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MediaTab } from '../context/MediaTab';

import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import music from '@/messages/uk/music.json';
import scenarioDesk from '@/messages/uk/scenarioDesk.json';
import show from '@/messages/uk/show.json';
import world from '@/messages/uk/world.json';
import type { ScenarioPage } from '@/types/campaign/scenario';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    decks: [] as { id: string; scenarioPageId: string | null }[],
    sound: { on: false, disabled: false, toggle: vi.fn() },
    nextRow: vi.fn(),
    locate: vi.fn(),
}));

vi.mock('@/lib/hooks/show', () => ({
    useDecks: () => ({ data: mocks.decks }),
    useDeck: (_: string, id: string | null) => ({
        data: id ? { slides: [{ id: 'a' }, { id: 's' }] } : undefined,
    }),
}));
vi.mock('@/lib/hooks/scenario', () => ({
    useNextRow: () => mocks.nextRow,
    useSharedSound: () => mocks.sound,
}));
vi.mock('@/lib/hooks/world', () => ({
    useWorldMaps: () => ({ data: [{ id: 'm1', name: 'Болото' }] }),
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement, video }: { placement: string; video: boolean }) => (
        <div data-testid="dock" data-placement={placement} data-video={video} />
    ),
}));
vi.mock('@/components/show/stage/ShowDeckStrip', () => ({
    ShowDeckStrip: ({
        sceneId,
        orientation,
    }: {
        sceneId: string;
        orientation: string;
    }) => <div data-testid="strip">{`${sceneId}:${orientation}`}</div>,
}));
vi.mock('@/components/show/stage/ShowTransport', () => ({
    ShowTransport: () => <div data-testid="transport" />,
}));
vi.mock('@/components/soundboard/SoundboardPanel', () => ({
    SoundboardPanel: () => <div data-testid="board" />,
}));

afterEach(() => {
    cleanup();
    mocks.decks = [];
    mocks.sound.on = false;
    mocks.sound.disabled = false;
    vi.clearAllMocks();
});

const page = { id: 'pg', content: { sections: [] } } as unknown as ScenarioPage;

const tab = (play: Partial<ScenarioPlay> = {}) =>
    render(
        <NextIntlClientProvider
            locale="uk"
            messages={{ music, scenarioDesk, show, world }}
        >
            <MediaTab
                campaignId="c"
                page={page}
                play={
                    {
                        lookup: { show: null },
                        currentRow: null,
                        nextRow: null,
                        pending: false,
                        locateRow: mocks.locate,
                        ...play,
                    } as unknown as ScenarioPlay
                }
            />
        </NextIntlClientProvider>
    );

describe('MediaTab', () => {
    it('mounts an inline dock without video, the scene grid and the board', () => {
        tab();

        const dock = screen.getByTestId('dock');

        expect(dock.dataset.placement).toBe('inline');
        expect(dock.dataset.video).toBe('false');
        expect(screen.getByTestId('strip').textContent).toBe('pg:grid');
        expect(screen.getByTestId('board')).toBeTruthy();
        expect(screen.getByText('Ще немає наборів')).toBeTruthy();
    });

    it('links to the scene deck editor', () => {
        mocks.decks = [{ id: 'd1', scenarioPageId: 'pg' }];
        tab();

        expect(
            screen
                .getByRole('link', { name: 'Додати картинки' })
                .getAttribute('href')
        ).toBe('/campaigns/c/dm/show/d1');
    });

    it('toggles the shared sound and says that it pauses for everyone', () => {
        mocks.sound.on = true;
        tab();

        const button = screen.getByRole('button', { name: 'Звук для гравців' });

        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.title).toContain('для всіх');

        fireEvent.click(button);
        expect(mocks.sound.toggle).toHaveBeenCalledOnce();
    });

    it('disables next row without one and calls it otherwise', () => {
        const name = { name: 'Наступний слайд (під час гри)' };

        tab();
        expect(
            screen.getByRole('button', name).hasAttribute('disabled')
        ).toBe(true);

        cleanup();
        tab({ nextRow: { id: 'r2' } as ScenarioPlay['nextRow'] });
        fireEvent.click(screen.getByRole('button', name));
        expect(mocks.nextRow).toHaveBeenCalledOnce();
    });

    it('scrolls to the current row and leaves the n / m counter to the transport', () => {
        tab({
            currentRow: { id: 'r1' } as ScenarioPlay['currentRow'],
            lookup: {
                show: {
                    deckId: 'd1',
                    curtain: false,
                    slide: { id: 's', title: 'Ліс', imageUrl: null },
                },
            } as unknown as ScenarioPlay['lookup'],
        });

        fireEvent.click(screen.getByTitle('До рядка зі слайдом'));
        expect(mocks.locate).toHaveBeenCalledWith('r1');
        expect(screen.queryByText(/\d\s*\/\s*\d/)).toBeNull();
    });

    it('names the world map when it is on screen', () => {
        tab({
            lookup: {
                show: { world: { mapId: 'm1' }, curtain: false },
            } as unknown as ScenarioPlay['lookup'],
        });

        expect(screen.getByText('Болото')).toBeTruthy();
    });

    it('always shows the transport and says the show is not started', () => {
        tab();

        expect(screen.getByTestId('transport')).toBeTruthy();
        expect(screen.getByText('Показ не почато')).toBeTruthy();
    });

    const onScreen = (state: object) =>
        tab({
            lookup: { show: state } as unknown as ScenarioPlay['lookup'],
        });

    const slide = { id: 's1', imageUrl: 'https://x/a.webp', title: 'Собор' };

    it('labels the slide on screen', () => {
        onScreen({ deckId: 'd', slide });

        expect(screen.getByText('Собор')).toBeTruthy();
    });

    it('shows the curtain instead of the slide and the map under it', () => {
        onScreen({
            deckId: 'd',
            slide,
            world: { mapId: 'm1' },
            curtain: true,
        });

        expect(screen.getByText('Заглушка')).toBeTruthy();
        expect(screen.queryByText('Собор')).toBeNull();
        expect(screen.queryByText('Болото')).toBeNull();
    });

    it('names the battle the players are called to', () => {
        onScreen({
            deckId: null,
            slide: null,
            battle: { id: 'b1', name: 'Засідка' },
        });

        expect(screen.getByText('Засідка')).toBeTruthy();
    });
});
