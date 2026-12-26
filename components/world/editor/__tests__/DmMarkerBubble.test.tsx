// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DmMarkerBubble } from '../DmMarkerBubble';
import { WorldEditorContext } from '../WorldEditorContext';

import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { WorldMapSummary, WorldMarker } from '@/types/campaign/world';

enableRealIntl();

vi.mock('@/components/world/location/LocationPagePanel', () => ({
    LocationPagePanel: ({
        open,
        dm,
    }: {
        open: boolean;
        dm?: { notes: ReactNode; settings: ReactNode };
    }) => (open ? <div data-testid="page-panel">{dm ? 'dm-tabs' : ''}</div> : null),
}));

vi.mock('@/components/world/editor/panels/MarkerPageTabs', () => ({
    MarkerNotesTab: () => <span>notes-tab</span>,
    MarkerSettingsTab: () => <span>settings-tab</span>,
}));

const update = vi.fn();

const remove = vi.fn();

const openMap = vi.fn();

const removeMap = vi.fn();

const marker = (over: Partial<WorldMarker> = {}) =>
    ({
        id: 'k1',
        kind: 'point',
        name: 'Місто',
        icon: 'city',
        description: null,
        alwaysVisible: false,
        childMapId: null,
        ...over,
    }) as WorldMarker;

const renderBubble = (
    m: WorldMarker,
    actions = { onClose: vi.fn() },
    layers: { id: string; name: string }[] = []
) => {
    const ctx = {
        campaignId: 'c1',
        detail: { map: { id: 'm1' }, markers: [m], layers },
        maps: [
            { id: 'm1', name: 'Світ', parentMapId: null },
            { id: 'm2', name: 'Печера', parentMapId: 'm1' },
        ] as WorldMapSummary[],
        selectedId: m.id,
        select: vi.fn(),
        openMap,
        redraw: vi.fn(),
        redrawId: null,
        editor: {
            marker: {
                update: { mutateOk: update },
                remove: { mutateOk: remove },
            },
            map: {
                move: { mutateOk: vi.fn() },
                remove: { mutateOk: removeMap },
            },
        },
    } as unknown as WorldEditorCtx;

    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <WorldEditorContext.Provider value={ctx}>
                <DmMarkerBubble marker={m} actions={actions} />
            </WorldEditorContext.Provider>
        </QueryClientProvider>
    );

    return actions;
};

const stubViewport = (width: number) =>
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('min-width: 1024px')
            ? width >= 1024
            : q.includes('max-width')
              ? width < 768
              : false,
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));

beforeEach(() => {
    stubViewport(800);
    remove.mockResolvedValue(true);
    removeMap.mockResolvedValue(true);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('DmMarkerBubble', () => {
    it('has no separate More entry; Open page is the single entry', () => {
        stubViewport(1280);

        renderBubble(marker());

        expect(screen.queryByLabelText('Докладніше')).toBeNull();
        expect(screen.queryByLabelText('Назва')).toBeNull();
        expect(screen.queryByTestId('page-panel')).toBeNull();

        fireEvent.click(screen.getByLabelText('Відкрити сторінку'));

        expect(screen.getByTestId('page-panel').textContent).toBe('dm-tabs');
    });

    it('on desktop opens the nested map from the compact label', () => {
        stubViewport(1280);

        renderBubble(marker({ childMapId: 'm2' }));

        fireEvent.click(screen.getByLabelText('Відкрити карту'));

        expect(openMap).toHaveBeenCalledWith('m2');
    });

    it('on a phone offers Open page and Open map, no inline form', () => {
        stubViewport(500);

        renderBubble(marker({ childMapId: 'm2' }));

        expect(screen.queryByLabelText('Назва')).toBeNull();
        expect(
            screen.getByRole('button', { name: 'Відкрити сторінку' })
        ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Відкрити карту' }));

        expect(openMap).toHaveBeenCalledWith('m2');
    });

    it('close goes through the actions', () => {
        stubViewport(1280);

        const actions = renderBubble(marker());

        fireEvent.click(screen.getByRole('button', { name: 'Закрити' }));

        expect(actions.onClose).toHaveBeenCalled();
    });

    it('deletes the location from the bubble after confirmation', async () => {
        stubViewport(1280);
        renderBubble(marker());

        fireEvent.click(screen.getByLabelText('Видалити'));

        expect(remove).not.toHaveBeenCalled();

        await screen.findByText('Маркер разом зі сторінкою буде видалено.');

        fireEvent.click(
            screen.getAllByRole('button', { name: 'Видалити' }).at(-1)!
        );

        await waitFor(() => expect(remove).toHaveBeenCalledWith('k1'));
    });
});
