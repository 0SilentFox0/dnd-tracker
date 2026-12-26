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

import { LocationPagePanel } from '../LocationPagePanel';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { PlayerMarkerBubble } from '@/components/world/play/PlayerMarkerBubble';
import { getLocationPage } from '@/lib/api/world';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import type { WorldMarker } from '@/types/campaign/world';
import type { LocationPageResponse } from '@/types/campaign/world-location';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/world', () => ({
    getLocationPage: vi.fn(),
    saveLocationPage: vi.fn(),
    uploadLocationImage: vi.fn(),
    discardWorldMapUpload: vi.fn(),
}));
vi.mock('@/components/rich-page/RichPageEditor', () => ({
    RichPageEditor: () => <div data-testid="editor" />,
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
    <QueryClientProvider client={new QueryClient()}>
        <ConfirmContext.Provider value={async () => false}>
            {ui}
        </ConfirmContext.Provider>
    </QueryClientProvider>
);

beforeEach(() => {
    vi.mocked(getLocationPage).mockResolvedValue(response(false));
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('LocationPagePanel', () => {
    it('loads nothing while closed', () => {
        render(
            wrap(
                <LocationPagePanel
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
                <LocationPagePanel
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
                <LocationPagePanel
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
                <LocationPagePanel
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                />
            )
        );

        expect(await screen.findByTestId('editor')).toBeTruthy();
    });

    const dm = {
        notes: <span>dm-notes-content</span>,
        settings: <span>dm-settings-content</span>,
    };

    it('adds Notes and Settings tabs for the DM only', async () => {
        vi.mocked(getLocationPage).mockResolvedValue(response(true));

        render(
            wrap(
                <LocationPagePanel
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                    dm={dm}
                />
            )
        );

        await screen.findByTestId('editor');

        expect(screen.getAllByRole('tab')).toHaveLength(5);

        const tabByName = (name: string) =>
            screen
                .getAllByRole('tab')
                .find((t) => t.id.endsWith(`-tab-${name}`))!;

        fireEvent.click(tabByName('notes'));

        expect(screen.getByText('dm-notes-content')).toBeTruthy();

        fireEvent.click(tabByName('settings'));

        expect(screen.getByText('dm-settings-content')).toBeTruthy();
    });

    it('ignores the DM tabs when the viewer cannot edit', async () => {
        render(
            wrap(
                <LocationPagePanel
                    campaignId="c1"
                    marker={marker}
                    open
                    onOpenChange={vi.fn()}
                    dm={dm}
                />
            )
        );

        await screen.findByText('Founded by dwarves');

        expect(document.getElementById('location-tab-notes')).toBeNull();
        expect(document.getElementById('location-tab-settings')).toBeNull();
    });
});

describe('PlayerMarkerBubble page action', () => {
    it('opens the page panel from the bubble', async () => {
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

describe('LocationPagePanel non-modal behaviour', () => {
    const renderOpen = (onOpenChange = vi.fn()) =>
        render(
            wrap(
                <div>
                    <button type="button">map-marker</button>
                    <LocationPagePanel
                        campaignId="c1"
                        marker={marker}
                        open
                        onOpenChange={onOpenChange}
                    />
                </div>
            )
        );

    it('does not block the map: no overlay, outside click keeps it open', async () => {
        const onOpenChange = vi.fn();

        renderOpen(onOpenChange);
        await screen.findByText('Founded by dwarves');

        expect(
            document.querySelector('[data-slot="dialog-overlay"]')
        ).toBeNull();

        fireEvent.pointerDown(screen.getByText('map-marker'));
        fireEvent.click(screen.getByText('map-marker'));

        expect(onOpenChange).not.toHaveBeenCalled();
        expect(document.body.style.pointerEvents).not.toBe('none');
    });

    it('closes with the close button and Escape', async () => {
        const onOpenChange = vi.fn();

        renderOpen(onOpenChange);
        await screen.findByText('Founded by dwarves');

        fireEvent.click(screen.getByRole('button', { name: /close/i }));

        expect(onOpenChange).toHaveBeenCalledWith(false);

        onOpenChange.mockClear();
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('labels the panel by its title', async () => {
        renderOpen();
        await screen.findByText('Founded by dwarves');

        expect(screen.getByRole('dialog', { name: 'Town' })).toBeTruthy();
    });

    it('below the desktop width lies over the sheet of the marker it was opened from', async () => {
        render(
            wrap(
                <ResponsiveDialog open onOpenChange={vi.fn()} title="Sheet">
                    <LocationPagePanel
                        campaignId="c1"
                        marker={marker}
                        open
                        onOpenChange={vi.fn()}
                    />
                </ResponsiveDialog>
            )
        );
        await screen.findByText('Founded by dwarves');

        const sheet = screen.getByRole('dialog', { name: 'Sheet', hidden: true });

        const panel = screen.getByRole('dialog', { name: 'Town' });

        const layer = (el: Element, at = '') =>
            Number(el.className.match(`(?:^|\\s)${at}z-(\\d+)`)?.[1]);

        expect(layer(panel, 'max-lg:')).toBeGreaterThanOrEqual(layer(sheet));
        expect(
            sheet.compareDocumentPosition(panel) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });

    it('rises over a map in full screen only, so that toasts stay over the page elsewhere', async () => {
        renderOpen();
        await screen.findByText('Founded by dwarves');

        const { classList } = screen.getByRole('dialog', { name: 'Town' });

        expect(classList).toContain('[:root[data-map-fullscreen]_&]:z-50');
        expect(classList).toContain('z-40');
    });

    it('docks flush below the real header bottom and cleans up', async () => {
        const header = document.createElement('header');

        header.setAttribute('data-app-header', '');

        header.getBoundingClientRect = () => ({ bottom: 69 }) as DOMRect;
        document.body.append(header);

        const { unmount } = renderOpen();

        await screen.findByText('Founded by dwarves');

        expect(
            document.documentElement.style.getPropertyValue(
                '--world-location-top'
            )
        ).toBe('69px');

        unmount();
        header.remove();

        expect(
            document.documentElement.style.getPropertyValue(
                '--world-location-top'
            )
        ).toBe('');
    });
});
