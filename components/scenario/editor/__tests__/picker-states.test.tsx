// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationBattleTrackBlock } from '@/components/world/location/inside/LocationBattleTrackBlock';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';

import { BattlePickerDialog } from '../dialogs/BattlePickerDialog';
import { SlidePickerDialog } from '../dialogs/SlidePickerDialog';
import { CopySlidesDialog } from '@/components/show/editor/menu/CopySlidesDialog';

const q = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock('@/lib/hooks/battles', () => ({ useBattleBriefs: () => q.value }));
vi.mock('@/lib/hooks/show', () => ({
    useDecks: () => q.value,
    useDeck: () => ({ data: undefined, isLoading: false }),
    useCopySlides: () => ({ copy: vi.fn(), pending: false }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/world', () => ({
    useLocationLinks: () => ({
        battles: [{ id: 'b1', item: null }],
        tracks: [],
        loading: true,
        error: null,
        retry: vi.fn(),
        actions: {},
        pending: false,
    }),
}));
vi.mock('@/components/scenario/editor/dialogs/SectionTrackDialog', () => ({
    SectionTrackDialog: () => null,
}));

afterEach(cleanup);

const failed = {
    data: undefined,
    isLoading: false,
    isPending: false,
    isError: true,
    error: new Error('offline'),
    refetch: vi.fn(),
};

const noop = () => {};

describe('pickers with a failed load', () => {
    it.each([
        [
            'battles',
            <BattlePickerDialog
                key="b"
                campaignId="c"
                open
                onOpenChange={noop}
                onPick={noop}
            />,
        ],
        [
            'slides',
            <SlidePickerDialog
                key="s"
                campaignId="c"
                pageId="p"
                open
                onOpenChange={noop}
                onPick={noop}
            />,
        ],
        [
            'copy target',
            <CopySlidesDialog
                key="c"
                campaignId="c"
                source={{ deckId: 'd', slides: [], slideId: 's' }}
                onClose={noop}
            />,
        ],
    ])('say so instead of %s being none', (_name, ui) => {
        mockMatchMedia(false);
        q.value = failed;
        render(ui);

        expect(screen.getByRole('alert').textContent).toContain('offline');
        expect(screen.queryByText(/\.(empty|none)$/)).toBeNull();
    });
});

describe('links of a location while the lists load', () => {
    it('are not called missing', () => {
        mockMatchMedia(false);
        render(
            <LocationBattleTrackBlock
                campaignId="c"
                links={{ battleIds: ['b1'], trackIds: [] }}
                onChange={noop}
            />
        );

        expect(screen.queryByText('worldLocation.links.missing')).toBeNull();
    });
});
