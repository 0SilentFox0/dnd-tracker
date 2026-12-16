// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowControlRail } from '../ShowControlRail';

import type { LayerPanelModel, ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({ data: null }),
}));
vi.mock('../ShowNowCard', () => ({ ShowNowCard: () => <div /> }));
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

    it('renders the soundboard in the sounds disclosure', () => {
        mount('rail');

        expect(screen.getByText('rail.sounds')).toBeTruthy();
        expect(screen.getByTestId('soundboard')).toBeTruthy();
    });

    it('renders the layer panel only when given a live model', () => {
        mount('rail');

        expect(screen.queryByTestId('layer-panel')).toBeNull();
        cleanup();

        mount('rail', { rows: [], toggle: vi.fn(), strike: vi.fn() });

        expect(screen.getByTestId('layer-panel')).toBeTruthy();
    });
});
