// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowControlRail } from '../ShowControlRail';

import { type CallControls, CallControlsContext } from '@/lib/hooks/call';
import type { LayerPanelModel, ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/media/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({ data: null }),
}));

const nowCard = vi.hoisted(() => ({ layers: undefined as unknown }));

vi.mock('../ShowNowCard', () => ({
    ShowNowCard: (p: { layers?: unknown }) => {
        nowCard.layers = p.layers;

        return <div />;
    },
}));
vi.mock('../ShowNowPlaying', () => ({
    ShowNowPlaying: () => <div data-testid="now-playing" />,
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: (p: { placement: string; video?: boolean; unlock?: boolean }) => (
        <div
            data-testid="audio-dock"
            data-placement={p.placement}
            data-video={String(p.video)}
            data-unlock={String(p.unlock)}
        />
    ),
}));
vi.mock('@/components/show/stage/ShowDeckStrip', () => ({
    ShowDeckStrip: () => <ol data-testid="deck-strip" />,
}));
vi.mock('@/components/show/stage/live/ShowLayerPanel', () => ({
    ShowLayerPanel: () => <div data-testid="layer-panel" />,
}));
vi.mock('@/components/show/world/ShowWorldControls', () => ({
    ShowWorldControls: () => <div />,
}));
vi.mock('@/components/soundboard/SoundboardPanel', () => ({
    SoundboardPanel: () => <div data-testid="soundboard" />,
}));

afterEach(cleanup);

const show = { deckId: 'd1', slide: { id: 's1' } } as unknown as ShowState;

const control = { send: vi.fn(), pending: false } as unknown as ShowControl;

const mount = (layout: 'rail' | 'sheet', live?: LayerPanelModel) =>
    render(
        <ShowControlRail
            campaignId="c1"
            show={show}
            control={control}
            layout={layout}
            live={live}
        />
    );

describe('ShowControlRail', () => {
    it('sheet layout includes the deck strip, rail does not', () => {
        mount('sheet');

        expect(screen.getByTestId('deck-strip')).toBeTruthy();

        cleanup();
        mount('rail');

        expect(screen.queryByTestId('deck-strip')).toBeNull();
    });

    it('switches world, music and sounds as tabs, not disclosures', () => {
        mount('rail');

        expect(
            screen.getAllByRole('tab').map((tab) => tab.textContent)
        ).toEqual(['rail.world', 'rail.music', 'rail.sounds']);
        expect(screen.queryByTestId('soundboard')).toBeNull();

        fireEvent.mouseDown(screen.getByRole('tab', { name: 'rail.sounds' }));

        expect(screen.getByTestId('soundboard')).toBeTruthy();
    });

    it('opens on the world tab when the world map is on screen', () => {
        render(
            <ShowControlRail
                campaignId="c1"
                show={{ ...show, world: {} } as unknown as ShowState}
                control={control}
                layout="rail"
            />
        );

        expect(
            screen.getByRole('tab', { name: 'rail.world' }).dataset.state
        ).toBe('active');
    });

    it('jumps to the world tab when the world map starts later', () => {
        const props = { campaignId: 'c1', control, layout: 'rail' as const };

        const { rerender } = render(<ShowControlRail {...props} show={show} />);

        const world = () => screen.getByRole('tab', { name: 'rail.world' });

        expect(world().dataset.state).toBe('inactive');
        rerender(
            <ShowControlRail
                {...props}
                show={{ ...show, world: {} } as unknown as ShowState}
            />
        );
        expect(world().dataset.state).toBe('active');
    });

    it('starts with the now-playing row and keeps an inline music dock without video', () => {
        const { container } = mount('rail');

        expect(
            container.firstElementChild?.firstElementChild?.firstElementChild
        ).toBe(screen.getByTestId('now-playing'));

        const dock = screen.getByTestId('audio-dock');

        expect(dock.dataset.placement).toBe('inline');
        expect(dock.dataset.video).toBe('false');
        expect(dock.dataset.unlock).toBe('false');
    });

    it('passes the Now card only the layers that are on', () => {
        const on = { id: 'a', type: 'drawing', start: 'manual' };

        const off = { id: 'b', type: 'drawing', start: 'manual' };

        render(
            <ShowControlRail
                campaignId="c1"
                show={
                    {
                        deckId: 'd1',
                        slide: { id: 's1', layers: [on, off] },
                    } as unknown as ShowState
                }
                control={control}
                layout="rail"
                live={{
                    rows: [
                        { layer: on, on: true, n: 1 },
                        { layer: off, on: false, n: 2 },
                    ] as unknown as LayerPanelModel['rows'],
                    toggle: vi.fn(),
                    strike: vi.fn(),
                }}
            />
        );

        expect(nowCard.layers).toEqual([on]);
    });

    it('renders the layer panel only when given a live model', () => {
        mount('rail');

        expect(screen.queryByTestId('layer-panel')).toBeNull();
        cleanup();

        mount('rail', { rows: [], toggle: vi.fn(), strike: vi.fn() });

        expect(screen.getByTestId('layer-panel')).toBeTruthy();
    });

    it('adds a Call tab only when voice calls are available', () => {
        mount('rail');

        expect(screen.queryByRole('tab', { name: 'rail.call' })).toBeNull();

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
                <ShowControlRail
                    campaignId="c1"
                    show={show}
                    control={control}
                    layout="rail"
                />
            </CallControlsContext.Provider>
        );

        expect(
            screen.getAllByRole('tab').map((tab) => tab.textContent)
        ).toEqual(['rail.world', 'rail.music', 'rail.sounds', 'rail.call']);
    });
});
