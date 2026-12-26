// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '@/components/ui/__tests__/uk-intl';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { WorldPlayClient } from '@/components/world/play/WorldPlayClient';
import * as api from '@/lib/api/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { worldHud } from '@/lib/utils/world/hud-layout';
import type { WorldView } from '@/types/campaign/world';

enableRealIntl();

const stored = vi.hoisted(() => ({ layout: null as unknown }));

vi.mock('@/lib/api/world');
vi.mock('@/lib/hooks/battle-interface', () => ({
    useUiLayout: () => ({ version: 1, layout: stored.layout }),
    useUiLayoutSync: () => undefined,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/campaigns/c1/world',
}));
vi.mock('@/lib/hooks/show', async (orig) => ({
    ...(await orig<object>()),
    usePusherShowSync: vi.fn(),
}));
vi.mock('@/components/world/map/WorldMapView', () => ({
    WorldMapView: ({
        handlers,
        slots,
    }: {
        handlers?: { onMarkerClick?(id: string): void };
        slots?: { card?: { content: React.ReactNode } };
    }) => (
        <div data-stub="map">
            <button type="button" onClick={() => handlers?.onMarkerClick?.('k1')}>
                pick
            </button>
            {slots?.card?.content}
        </div>
    ),
}));

const map = {
    id: 'm1',
    name: 'World',
    parentMarkerId: null,
    parentMapId: null,
    imageUrl: 'https://x/w.webp',
    width: 800,
    height: 600,
    fogEnabled: false,
    revealRadius: 0.05,
    entryX: 0.5,
    entryY: 0.5,
    updatedAt: '',
};

const view = {
    map,
    markers: [
        {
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
            description: null,
            alwaysVisible: true,
            sortOrder: 0,
            childMapId: null,
            layerId: null,
        },
    ],
    heroes: [],
    reveals: [],
    maps: [map],
    notes: [],
    layers: [],
    fog: false,
} as unknown as WorldView;

const tree = (client: QueryClient) => (
    <ConfirmProvider>
        <QueryClientProvider client={client}>
            <WorldPlayClient campaignId="c1" campaignName="Camp" mapId="m1" />
        </QueryClientProvider>
    </ConfirmProvider>
);

const screenOf = (width: number) =>
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: width >= Number(/min-width:\s*(\d+)px/.exec(q)?.[1] ?? 1e9),
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));

const open = async () => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const result = render(tree(client));

    fireEvent.click(await screen.findByRole('button', { name: 'pick' }));
    fireEvent.click(
        await screen.findByRole('button', { name: 'Докладніше' })
    );

    return { ...result, client };
};

beforeEach(() => {
    stored.layout = null;
    vi.mocked(api.getWorldView).mockResolvedValue(view);
    vi.mocked(api.getTravelLog).mockResolvedValue([]);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
            unobserve() {}
        }
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: 1600,
        height: 900,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 1600,
        bottom: 900,
        toJSON: () => '',
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const blocks = { v: 1, world: { blocks: worldHud.defaults } };

describe('a stored world layout', () => {
    it('arriving on an open screen keeps the map node and a typed note', async () => {
        screenOf(1440);

        const { rerender, client, container } = await open();

        const mapNode = container.querySelector('[data-stub="map"]');

        fireEvent.change(screen.getByLabelText('Нова нотатка'), {
            target: { value: 'draft' },
        });

        stored.layout = blocks;
        rerender(tree(client));

        const note = screen.getByLabelText('Нова нотатка') as HTMLTextAreaElement;

        expect(note.closest('[data-hud-slot="work"]')).not.toBeNull();
        expect(note.value).toBe('draft');
        expect(document.querySelector('[data-stub="map"]')).toBe(mapNode);
    });

    it('is ignored at 1023 px', async () => {
        stored.layout = blocks;
        screenOf(1023);

        await open();

        expect(document.querySelector('[data-hud-grid]')).toBeNull();
    });
});
