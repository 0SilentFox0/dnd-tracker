// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocationPageDialog } from '../LocationPageDialog';

import { PlayerMarkerBubble } from '@/components/world/play/PlayerMarkerBubble';
import { getLocationPage } from '@/lib/api/world';
import type { WorldMarker } from '@/types/world';
import type { LocationPageResponse } from '@/types/world-location';

vi.mock('@/lib/api/world', () => ({
    getLocationPage: vi.fn(),
    saveLocationPage: vi.fn(),
    uploadLocationImage: vi.fn(),
    discardWorldMapUpload: vi.fn(),
}));
vi.mock('../LocationRichEditor', () => ({
    LocationRichEditor: () => <div data-testid="editor" />,
}));

const doc = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});

const response = (canEdit: boolean, lore = doc('Founded by dwarves')) =>
    ({
        canEdit,
        collected: { childMap: null, markers: [], quests: [] },
        page: {
            markerId: 'k1',
            bannerUrl: null,
            gallery: [],
            kind: null,
            lore,
            facts: { tags: [], fields: [], text: doc('') },
            inside: doc(''),
            version: 1,
        },
    }) as LocationPageResponse;

const marker = { id: 'k1', name: 'Town', icon: 'city' } as WorldMarker;

const wrap = (ui: ReactNode) => (
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
);

beforeEach(() => {
    vi.mocked(getLocationPage).mockResolvedValue(response(false));
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('LocationPageDialog', () => {
    it('loads nothing while closed', () => {
        render(
            wrap(
                <LocationPageDialog
                    campaignId="c1"
                    marker={marker}
                    open={false}
                    onOpenChange={vi.fn()}
                />
            )
        );

        expect(getLocationPage).not.toHaveBeenCalled();
    });

    it('shows the lore read-only for a player', async () => {
        render(
            wrap(
                <LocationPageDialog
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                />
            )
        );

        expect(await screen.findByText('Founded by dwarves')).toBeTruthy();
        expect(screen.queryByTestId('editor')).toBeNull();
        expect(screen.queryByRole('toolbar')).toBeNull();
    });

    it('shows the empty note when the lore is empty', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(
            response(false, { type: 'doc', content: [] })
        );

        render(
            wrap(
                <LocationPageDialog
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                />
            )
        );

        expect(
            await screen.findByText(/lore.empty|Nothing is known/)
        ).toBeTruthy();
    });

    it('gives the DM the editor', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(response(true));

        render(
            wrap(
                <LocationPageDialog
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                />
            )
        );

        expect(await screen.findByTestId('editor')).toBeTruthy();
    });
});

describe('PlayerMarkerBubble page action', () => {
    it('opens the page dialog from the bubble', async () => {
        render(
            wrap(
                <PlayerMarkerBubble
                    campaignId="c1"
                    marker={marker}
                    actions={{ onMore: vi.fn(), onClose: vi.fn() }}
                />
            )
        );

        expect(getLocationPage).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole('button', { name: /openPage|open page/i })
        );

        await waitFor(() =>
            expect(getLocationPage).toHaveBeenCalledWith('c1', 'k1')
        );
        expect(await screen.findByText('Founded by dwarves')).toBeTruthy();
    });
});
