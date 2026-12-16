// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowControlRail } from '../ShowControlRail';

import type { ShowControl } from '@/lib/hooks/show';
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
vi.mock('@/components/show/world/ShowWorldControls', () => ({
    ShowWorldControls: () => <div />,
}));
vi.mock('@/components/soundboard/SoundboardPanel', () => ({
    SoundboardPanel: () => <div data-testid="soundboard" />,
}));

afterEach(cleanup);

const show = { deckId: 'd1', slide: { id: 's1' } } as unknown as ShowState;

const control = { send: vi.fn(), pending: false } as unknown as ShowControl;

const mount = (layout: 'rail' | 'sheet') =>
    render(
        <ShowControlRail
            campaignId="c1"
            show={show}
            control={control}
            layout={layout}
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
});
