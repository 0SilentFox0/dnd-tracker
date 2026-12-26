// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WorldEditorPageClient } from '@/app/(app)/campaigns/[id]/dm/world/page-client';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import { ZoomControls } from '@/components/world/map/view/ZoomControls';
import { WorldPlayClient } from '@/components/world/play/WorldPlayClient';
import * as api from '@/lib/api/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { WorldView } from '@/types/campaign/world';

enableRealIntl();

const eyes = vi.hoisted(() => ({ heroId: null as string | null }));

vi.mock('@/lib/api/world');
vi.mock('@/lib/hooks/battle-interface', () => ({
    useUiLayout: () => ({ version: 0, layout: null }),
    useUiLayoutSync: () => undefined,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/campaigns/c1/world',
}));
vi.mock('next/image', () => ({
    default: (p: { alt: string }) => <img alt={p.alt} />,
}));
vi.mock('@/lib/hooks/show', async (orig) => ({
    ...(await orig<object>()),
    usePusherShowSync: vi.fn(),
}));

const map = {
    id: 'm1',
    name: 'World',
    parentMarkerId: null,
    parentMapId: null,
    imageUrl: 'https://x/w.webp',
    width: 800,
    height: 600,
    fogEnabled: true,
    revealRadius: 0.05,
    entryX: 0.5,
    entryY: 0.5,
    updatedAt: '',
};

const layer = {
    id: 'l1',
    name: 'Sea',
    color: null,
    imageUrl: null,
    imageRect: null,
    opacity: 1,
};

const marker = {
    id: 'k1',
    mapId: 'm1',
    kind: 'point',
    x: 0.4,
    y: 0.4,
    polygon: null,
    name: 'Town',
    icon: null,
    color: null,
    dmNote: null,
    description: 'Old market town',
    alwaysVisible: true,
    sortOrder: 0,
    childMapId: null,
    layerId: 'l1',
};

const view = {
    map,
    markers: [marker],
    heroes: [],
    reveals: [],
    maps: [map],
    notes: [],
    layers: [layer],
    fog: true,
} as unknown as WorldView;

vi.mock('@/lib/hooks/world/useWorldMaps', () => ({
    useWorldMaps: () => ({ data: [map], isPending: false, isError: false }),
}));
vi.mock('@/lib/hooks/world/useWorldMap', () => ({
    useWorldMap: () => ({
        data: {
            map,
            markers: [marker],
            heroes: [],
            enemies: [],
            layers: [layer],
        },
        isPending: false,
        isError: false,
    }),
}));
vi.mock('@/lib/hooks/world/useWorldEditor', () => ({
    useWorldEditor: () => ({
        marker: { create: {}, update: {}, remove: {} },
        map: { update: {} },
        layers: { create: {}, update: {}, remove: {}, heroes: {} },
    }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldHeroes', () => ({
    useWorldHeroes: () => ({ heroes: [] }),
}));
vi.mock('@/lib/hooks/world/travel/useHeroEyes', () => ({
    useHeroEyes: () => ({
        asHeroId: eyes.heroId,
        setAsHeroId: vi.fn(),
        view: { data: view, isPending: false, isError: false },
        layers: {
            items: [layer],
            hidden: new Set<string>(),
            toggle: vi.fn(),
            showUnlayered: false,
        },
    }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldEnemies', () => ({
    useWorldEnemies: () => ({ create: {}, update: {}, remove: {} }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldTrail', () => ({
    useWorldTrail: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldSessions', () => ({
    useWorldSessions: () => ({ active: undefined }),
}));
vi.mock('@/lib/hooks/world/travel/useWorldTravel', () => ({
    useWorldTravel: () => ({ travel: { mutateOk: vi.fn() } }),
}));
vi.mock('@/lib/hooks/world/markers/useRemoveMarker', () => ({
    useRemoveMarker: () => undefined,
}));
vi.mock('@/components/world/map/WorldMapView', () => ({
    WorldMapView: ({
        handlers,
        slots,
    }: {
        handlers?: { onMarkerClick?(id: string): void };
        slots?: { card?: { content: ReactNode } };
    }) => (
        <div data-stub="map">
            <button type="button" onClick={() => handlers?.onMarkerClick?.('k1')}>
                pick
            </button>
            {slots?.card?.content}
        </div>
    ),
}));
vi.mock('@/components/world/travel/TravelPanel', () => ({
    TravelPanel: () => <div data-stub="travel" />,
}));
vi.mock('@/components/world/travel/SessionsPanel', () => ({
    SessionsPanel: () => null,
}));
vi.mock('@/components/world/editor/maps/WorldMapSettings', () => ({
    WorldMapSettings: () => <div data-stub="settings" />,
}));
vi.mock('@/components/world/editor/maps/NewWorldMapDialog', () => ({
    NewWorldMapDialog: () => null,
}));
vi.mock('@/components/world/nav/MapTree', () => ({
    MapTree: () => <div data-stub="tree" />,
}));
vi.mock('@/components/world/editor/layers/LayersPanel', () => ({
    LayersPanel: () => <div data-stub="layers" />,
}));

const DEVICES = [
    ['desktop', true],
    ['phone', false],
] as const;

const media = (desktop: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: desktop,
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));

const client = () =>
    new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false } },
    });

const dm = () =>
    renderWithConfirm(
        <QueryClientProvider client={client()}>
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Camp"
                mapId="m1"
            />
        </QueryClientProvider>
    );

const press = (code: string) => fireEvent.keyDown(window, { code });

beforeEach(() => {
    eyes.heroId = null;
    localStorage.clear();
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
            unobserve() {}
        }
    );
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('the zoom strip without a layout', () => {
    it.each([true, false])('cover=%s', (cover) => {
        const { container } = renderWithConfirm(
            <ZoomControls
                zoom={{ value: 1, min: 1 }}
                actions={{ zoomBy: vi.fn(), reset: vi.fn() }}
                cover={cover}
                fullscreen={{ full: false, toggle: vi.fn() }}
            />
        );

        expect(container.innerHTML).toMatchSnapshot();
    });
});

describe.each(DEVICES)('the world map without a layout, %s', (_, desktop) => {
    beforeEach(() => media(desktop));

    it('DM builds', () => {
        expect(dm().container.innerHTML).toMatchSnapshot();
    });

    it('DM plays', () => {
        const { container } = dm();

        press('KeyG');

        expect(container.innerHTML).toMatchSnapshot();
    });

    it('DM with the tree, the layers and the map settings', () => {
        const { container } = dm();

        press('KeyT');
        press('KeyL');

        const settings = container.querySelector(
            '[data-tour="world.settings"]'
        );

        if (settings) fireEvent.click(settings);

        expect(document.body.innerHTML).toMatchSnapshot();
    });

    it('DM through the eyes of a hero', () => {
        eyes.heroId = 'h1';

        expect(dm().container.innerHTML).toMatchSnapshot();
    });

    it('player with filters and notes', async () => {
        vi.mocked(api.getWorldView).mockResolvedValue(view);
        vi.mocked(api.getTravelLog).mockResolvedValue([]);

        renderWithConfirm(
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } },
                    })
                }
            >
                <WorldPlayClient
                    campaignId="c1"
                    campaignName="Camp"
                    mapId="m1"
                />
            </QueryClientProvider>
        );

        fireEvent.click(await screen.findByRole('button', { name: 'pick' }));
        fireEvent.click(
            await screen.findByRole('button', { name: 'Докладніше' })
        );

        expect(document.body.innerHTML).toMatchSnapshot();
    });
});
