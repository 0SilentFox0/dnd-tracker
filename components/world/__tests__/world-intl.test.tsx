// @vitest-environment happy-dom
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WorldMarkerPanel } from '../editor/panels/WorldMarkerPanel';
import { WorldEditorContext } from '../editor/WorldEditorContext';
import { WorldToolHint } from '../editor/WorldToolbar';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { TerrainEntryHostProvider } from '@/lib/hooks/terrain-location';
import type { WorldEditorCtx } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { WorldMarker } from '@/types/campaign/world';

enableRealIntl();

const marker: WorldMarker = {
    id: 'k1',
    mapId: 'm1',
    kind: 'zone',
    x: 0.5,
    y: 0.5,
    polygon: null,
    name: 'Keep',
    icon: null,
    color: '#d3b060',
    dmNote: null,
    description: null,
    alwaysVisible: false,
    sortOrder: 0,
    childMapId: null,
    labelMode: null,
    fillOpacity: null,
    layerId: null,
};

const ctx = {
    campaignId: 'c1',
    detail: { map: { id: 'm1', name: 'Ashan' }, markers: [marker] },
    maps: [],
    selectedId: marker.id,
    select: vi.fn(),
    openMap: vi.fn(),
    tool: 'select',
    setTool: vi.fn(),
    redrawId: null,
    redraw: vi.fn(),
    editor: {
        marker: {
            update: { mutateOk: vi.fn() },
            remove: { mutateOk: vi.fn() },
        },
        map: { create: { isPending: false } },
    },
} as unknown as WorldEditorCtx;

describe('world en', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', (q: string) => ({
            matches: false,
            media: q,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        }));
    });

    afterEach(cleanup);

    it('WorldMarkerPanel and WorldToolHint render English labels without raw keys', async () => {
        await renderWithIntl(
            <AppRouterContext.Provider value={{ push: vi.fn() } as never}>
                <ConfirmProvider>
                    <QueryClientProvider client={new QueryClient()}>
                        <WorldEditorContext.Provider value={ctx}>
                            <TerrainEntryHostProvider>
                                <WorldMarkerPanel />
                            </TerrainEntryHostProvider>
                            <WorldToolHint tool="zone" vertices={3} />
                        </WorldEditorContext.Provider>
                    </QueryClientProvider>
                </ConfirmProvider>
            </AppRouterContext.Provider>,
            { locale: 'en', namespaces: ['common', 'validation', 'world'] }
        );

        expect(screen.getByText('Zone · Ashan')).toBeInTheDocument();
        expect(screen.getByText('Redraw zone')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent(
            'Click to add vertices (3) · double-click to close'
        );
        expect(document.body.textContent).not.toMatch(/world\./);
    });
});
