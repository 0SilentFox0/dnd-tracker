// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WorldEditorPageClient } from '../page-client';

const replace = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace }),
    usePathname: () => '/campaigns/c1/dm/world',
}));

const detail = {
    map: { id: 'm2', name: 'Печера', entryX: 0.5, entryY: 0.5 },
    markers: [{ id: 'k1', name: 'Місто' }],
    heroes: [],
    enemies: [],
};

vi.mock('@/lib/hooks/battle-interface', () => ({
    useUiLayout: () => ({ version: 0, layout: null }),
    useUiLayoutSync: () => undefined,
}));
vi.mock('@/lib/hooks/world/useWorldMaps', () => ({
    useWorldMaps: () => ({
        data: [
            { id: 'm1', name: 'Світ' },
            { id: 'm2', name: 'Печера' },
        ],
        isPending: false,
        isError: false,
    }),
}));
vi.mock('@/lib/hooks/world/useWorldMap', () => ({
    useWorldMap: () => ({ data: detail, isPending: false, isError: false }),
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
    useHeroEyes: () => ({ asHeroId: null, setAsHeroId: vi.fn(), view: {} }),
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
vi.mock('@/components/world/nav/TrailLegend', () => ({
    TrailLegend: () => null,
}));
vi.mock('@/components/world/nav/TrailBubble', () => ({
    TrailBubble: () => null,
}));
vi.mock('@/components/world/travel/SessionsPanel', () => ({
    SessionsPanel: () => null,
}));
vi.mock('@/components/world/editor/EnemyCard', () => ({
    EnemyCard: () => null,
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useConfirm: () => vi.fn(),
}));
vi.mock('@/lib/hooks/world/markers/useRemoveMarker', () => ({
    useRemoveMarker: () => undefined,
}));
vi.mock('@/components/world/editor/WorldToolbar', () => ({
    WorldToolbar: ({
        drawing,
        onSettings,
        children,
    }: {
        drawing: { tool: string; setTool(t: string, pin?: boolean): void };
        onSettings(): void;
        children?: React.ReactNode;
    }) => (
        <div>
            <button type="button" onClick={onSettings}>
                settings
            </button>
            <button type="button" onClick={() => drawing.setTool('move')}>
                tool:{drawing.tool}
            </button>
            <button
                type="button"
                onClick={() => drawing.setTool('point', true)}
            >
                pin-point
            </button>
            {children}
        </div>
    ),
    WorldToolHint: () => null,
}));
vi.mock('@/components/world/travel/TravelPanel', () => ({
    TravelPanel: ({
        actions: { onMoved },
    }: {
        actions: { onMoved(e: unknown): void };
    }) => (
        <div>
            <span>travel-panel</span>
            <button
                type="button"
                onClick={() =>
                    onMoved({ kind: 'exit', fromMapId: 'm2', destMapId: 'm1' })
                }
            >
                exit
            </button>
            <button
                type="button"
                onClick={() =>
                    onMoved({
                        kind: 'travel',
                        fromMapId: 'm2',
                        destMapId: 'm2',
                    })
                }
            >
                plain
            </button>
        </div>
    ),
}));
vi.mock('@/components/world/map/WorldMapView', () => ({
    WorldMapView: ({
        slots,
    }: {
        slots?: {
            card?: { content: React.ReactNode };
            fullscreen?: { toggle(): void };
        };
    }) => (
        <div>
            map{slots?.card?.content}
            <button type="button" onClick={slots?.fullscreen?.toggle}>
                full-screen
            </button>
        </div>
    ),
}));
vi.mock('@/components/world/editor/panels/HeroEyesSelect', () => ({
    HeroEyesSelect: () => null,
}));
vi.mock('@/components/world/editor/maps/NewWorldMapDialog', () => ({
    NewWorldMapDialog: () => null,
}));
vi.mock('@/components/world/editor/WorldBreadcrumbs', () => ({
    WorldBreadcrumbs: () => null,
}));
vi.mock('@/components/world/nav/MapTree', () => ({
    MapTree: ({
        footer,
        onOpen,
    }: {
        footer?: React.ReactNode;
        onOpen(id: string): void;
    }) => (
        <div>
            <button type="button" onClick={() => onOpen('m1')}>
                tree-open-m1
            </button>
            {footer}
        </div>
    ),
}));
vi.mock('@/components/world/editor/ModeSwitch', () => ({
    ModeSwitch: ({ onChange }: { onChange(m: 'build' | 'play'): void }) => (
        <button type="button" onClick={() => onChange('play')}>
            mode-play
        </button>
    ),
}));
vi.mock('@/components/world/editor/DmMarkerBubble', () => ({
    DmMarkerBubble: ({
        actions,
    }: {
        actions: { onClose(): void };
    }) => (
        <div>
            <span>bubble</span>
            <button type="button" onClick={actions.onClose}>
                close-bubble
            </button>
        </div>
    ),
}));
vi.mock('@/components/world/editor/maps/WorldMapSettings', () => ({
    WorldMapSettings: () => null,
}));
vi.mock('@/components/world/editor/panels/WorldMarkerPanel', () => ({
    WorldMarkerPanel: () => <span>marker-panel</span>,
}));
vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({
        open,
        children,
    }: {
        open: boolean;
        children: React.ReactNode;
    }) => (open ? <>{children}</> : null),
}));

beforeEach(() => {
    vi.stubGlobal('matchMedia', (q: string) => ({
        matches: false,
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));
});

afterEach(() => {
    cleanup();
    replace.mockReset();
});

const openViewControls = () => {
    const toggle = screen.queryByLabelText('worldEditor.viewControls.show');

    if (toggle) fireEvent.click(toggle);
};

describe('WorldEditorPageClient', () => {
    it('після «Вийти» відкриває батьківську карту, інструмент лишається «Переміщення»', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
            />
        );

        fireEvent.click(screen.getByText('tool:select'));
        fireEvent.click(screen.getByText('exit'));

        expect(replace).toHaveBeenCalledWith('/campaigns/c1/dm/world?map=m1');
        expect(screen.getByText('tool:move')).toBeTruthy();
        expect(screen.getByText('travel-panel')).toBeTruthy();
    });

    it('initialSelectedId показує бульбашку без окремої панелі маркера', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
                initialSelectedId="k1"
            />
        );

        expect(screen.getByText('bubble')).toBeTruthy();
        expect(screen.queryByText('marker-panel')).toBeNull();
    });

    it('закриття бульбашки знімає вибір', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
                initialSelectedId="k1"
            />
        );

        fireEvent.click(screen.getByText('close-bubble'));

        expect(screen.queryByText('bubble')).toBeNull();
    });

    it('режим «Гра» вмикає інструмент героїв і панель подорожі', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
            />
        );

        openViewControls();
        fireEvent.click(screen.getByText('mode-play'));

        expect(screen.getByText('tool:move')).toBeTruthy();
        expect(screen.getByText('travel-panel')).toBeTruthy();
    });

    it('дерево карт відкриває карту за кліком', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
            />
        );

        openViewControls();
        fireEvent.click(
            document.querySelector('[data-tour="world.places"]') as HTMLElement
        );
        fireEvent.click(screen.getByText('tree-open-m1'));

        expect(replace).toHaveBeenCalledWith('/campaigns/c1/dm/world?map=m1');
    });

    it('без initialSelectedId маркер не вибрано', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
            />
        );

        expect(screen.queryByText('marker-panel')).toBeNull();
        expect(screen.queryByText('bubble')).toBeNull();
    });

    it('звичайне переміщення карту не змінює', () => {
        render(
            <WorldEditorPageClient
                campaignId="c1"
                campaignName="Кампанія"
                mapId="m2"
            />
        );

        fireEvent.click(screen.getByText('tool:select'));
        fireEvent.click(screen.getByText('plain'));

        expect(replace).not.toHaveBeenCalled();
    });

    describe('Esc ladder', () => {
        const esc = () => fireEvent.keyDown(document.body, { key: 'Escape' });

        const renderSelected = () =>
            render(
                <WorldEditorPageClient
                    campaignId="c1"
                    campaignName="Кампанія"
                    mapId="m2"
                    initialSelectedId="k1"
                />
            );

        it('Esc closes the bubble in one step', () => {
            renderSelected();

            expect(screen.getByText('bubble')).toBeTruthy();

            esc();

            expect(screen.queryByText('bubble')).toBeNull();
        });

        it('a pinned tool steps back to select before the selection clears', () => {
            renderSelected();
            fireEvent.click(screen.getByText('pin-point'));

            expect(screen.getByText('tool:point')).toBeTruthy();
            expect(screen.queryByText('bubble')).toBeNull();

            esc();

            expect(screen.getByText('tool:select')).toBeTruthy();
            expect(screen.getByText('bubble')).toBeTruthy();

            esc();

            expect(screen.queryByText('bubble')).toBeNull();
        });

        it('Esc with nothing open changes nothing', () => {
            render(
                <WorldEditorPageClient
                    campaignId="c1"
                    campaignName="Кампанія"
                    mapId="m2"
                />
            );
            esc();

            expect(screen.getByText('tool:select')).toBeTruthy();
        });
    });

    describe('panels over the map in full screen', () => {
        const openMap = (desktop: boolean) => {
            vi.stubGlobal('matchMedia', (q: string) => ({
                matches: desktop,
                media: q,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            }));
            render(
                <WorldEditorPageClient
                    campaignId="c1"
                    campaignName="Camp"
                    mapId="m2"
                />
            );
            openViewControls();
            fireEvent.click(screen.getByText('full-screen'));

            return screen.getByRole('region', {
                name: 'world.zoom.fullscreen',
            });
        };

        it('settings, layers and the map tree open inside the full-screen layer', () => {
            const layer = openMap(true);

            fireEvent.click(screen.getByText('settings'));
            fireEvent.click(screen.getByLabelText('world.layers.toggle'));
            fireEvent.click(
                document.querySelector(
                    '[data-tour="world.places"]'
                ) as HTMLElement
            );

            const panels = [
                ...document.querySelectorAll('.world-game-side-panel'),
            ];

            expect(panels).toHaveLength(3);
            expect(panels.every((panel) => layer.contains(panel))).toBe(true);
        });

        it.each([
            ['desktop', true],
            ['narrow', false],
        ])('so does the travel panel (%s)', (_, desktop) => {
            const layer = openMap(desktop);

            fireEvent.click(screen.getByText('tool:select'));

            expect(layer.contains(screen.getByText('travel-panel'))).toBe(true);
        });
    });
});
