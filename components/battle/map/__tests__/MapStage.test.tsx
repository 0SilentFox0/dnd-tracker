// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapStage, type MapStageProps } from '../MapStage';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

enableRealIntl();

vi.mock('../hazard-fx/renderer', () => ({
    createHazardRenderer: () => ({
        setMasks: vi.fn(),
        frame: vi.fn(),
        resize: vi.fn(),
        dispose: vi.fn(),
    }),
}));

vi.mock('../hazard-fx/mask-texture', async (orig) => ({
    ...(await orig<typeof import('../hazard-fx/mask-texture')>()),
    drawMasks: () => [{}, {}, {}],
}));

const lit = vi.hoisted(() => ({ lights: [] as { x: number; y: number }[] }));

vi.mock('../art/LightingCanvas', () => ({
    LightingCanvas: ({ map }: { map: { lights?: { x: number; y: number }[] } }) => {
        lit.lights = map.lights ?? [];

        return null;
    },
}));

afterEach(cleanup);

const base = createMockParticipant();

const at = (id: string, x: number, y: number): BattleParticipant => ({
    ...base,
    basicInfo: { ...base.basicInfo, id, name: id, avatar: undefined },
    battleData: { ...base.battleData, position: { x, y }, reserved: false },
});

const map: BattleMapConfig = {
    cols: 4,
    rows: 3,
    background: null,
    opacity: 0.3,
};

const props = (overrides: Partial<MapStageProps> = {}): MapStageProps => ({
    map,
    participants: [at('hero', 0, 0), at('orc', 3, 2)],
    editing: { mode: null },
    layout: {
        win: { x: 0, y: 0 },
        size: { width: 400, height: 300 },
        pxPerUnit: 1,
        detail: 1,
        rotated: false,
        phone: false,
        window: null,
    },
    interaction: {
        painting: false,
        preview: new Set<string>(),
        svgRef: { current: null },
        onStrokeStart: vi.fn(),
        wasDragged: () => false,
    },
    ...overrides,
});

describe('MapStage', () => {
    it('renders the grid and one token per placed participant', () => {
        const { container } = render(<MapStage {...props()} />);

        expect(container.querySelector('svg[data-fx-grid]')).not.toBeNull();
        expect(
            container.querySelector('[data-fx-participant="hero"]')
        ).not.toBeNull();
        expect(
            container.querySelector('[data-fx-participant="orc"]')
        ).not.toBeNull();
    });

    it('leaves out reserve participants', () => {
        const reserve = at('bench', 1, 1);

        reserve.battleData.reserved = true;

        const { container } = render(
            <MapStage
                {...props({ participants: [at('hero', 0, 0), reserve] })}
            />
        );

        expect(
            container.querySelector('[data-fx-participant="bench"]')
        ).toBeNull();
    });

    describe('lamps in the dark', () => {
        const lampsOf = (view: MapStageProps['view']) => {
            const friend = at('friend', 3, 2);

            render(
                <MapStage
                    {...props({
                        map: { ...map, ambientLight: 'darkness' },
                        participants: [at('hero', 0, 0), friend],
                        view,
                    })}
                />
            );

            return lit.lights.map(({ x, y }) => `${x}:${y}`);
        };

        it('everybody drawn carries a torch', () => {
            expect(lampsOf(undefined)).toEqual(['0:0', '3:2']);
        });

        it('an ally whom the map mode hides gives no light away', () => {
            const mode = { visibleIds: new Set(['hero']) } as unknown as ModeView;

            expect(lampsOf({ mode })).toEqual(['0:0']);
        });
    });

    describe('the strength of a wall spell', () => {
        const barOf = (over: Partial<MapStageProps>) => {
            const { container } = render(
                <MapStage
                    {...props({
                        map: {
                            ...map,
                            wallSegments: {
                                s1: {
                                    ac: 10,
                                    hp: 5,
                                    maxHp: 10,
                                    cells: ['3:1', '3:2'],
                                    mods: {},
                                },
                            },
                        },
                        ...over,
                    })}
                />
            );

            const bar = container.querySelector('[data-segment-bar]');

            cleanup();

            return bar;
        };

        const fogOf = (visible: string[]): MapStageProps['editing'] => ({
            mode: null,
            fog: {
                mode: 'vision',
                revealed: [],
                visible: new Set(visible),
                explored: new Set(['3:1', '3:2']),
                dmEditing: false,
            },
        });

        const modeOf = (cells: string[] | null) => ({
            mode: {
                visibleIds: new Set(['hero', 'orc']),
                cells: cells && new Set(cells),
            } as unknown as ModeView,
        });

        it('is shown over the cells the viewer sees', () => {
            expect(barOf({})).not.toBeNull();
            expect(barOf({ editing: fogOf(['3:2']) })).not.toBeNull();
            expect(barOf({ view: modeOf(['3:2']) })).not.toBeNull();
            expect(barOf({ view: modeOf(null) })).not.toBeNull();
        });

        it('starts at a cell the viewer sees, not at the hidden end of the wall', () => {
            const top = (el: Element | null) => (el as HTMLElement).style.top;

            const whole = top(barOf({}));

            expect(top(barOf({ editing: fogOf(['3:1']) }))).toBe(whole);
            expect(top(barOf({ editing: fogOf(['3:2']) }))).not.toBe(whole);
        });

        it('is not drawn over the fog and the dark of a maze', () => {
            expect(barOf({ editing: fogOf(['0:0']) })).toBeNull();
            expect(barOf({ view: modeOf(['0:0']) })).toBeNull();
        });

        it('the DM sees it everywhere', () => {
            expect(
                barOf({ editing: { ...fogOf(['0:0']), dmView: true } })
            ).not.toBeNull();
        });
    });

    it('forwards a token click unless the pointer was dragged', () => {
        const onTokenClick = vi.fn();

        const first = render(
            <MapStage {...props({ actions: { onTokenClick } })} />
        );

        fireEvent.click(
            first.container.querySelector(
                '[data-fx-participant="hero"]'
            ) as Element
        );
        expect(onTokenClick).toHaveBeenCalledWith('hero');

        cleanup();
        onTokenClick.mockClear();

        const dragged = props({ actions: { onTokenClick } });

        dragged.interaction.wasDragged = () => true;

        const second = render(<MapStage {...dragged} />);

        fireEvent.click(
            second.container.querySelector(
                '[data-fx-participant="hero"]'
            ) as Element
        );
        expect(onTokenClick).not.toHaveBeenCalled();
    });

    it('mounts the edge editor only while an edge tool is active', () => {
        const idle = render(<MapStage {...props()} />);

        expect(idle.container.querySelector('[data-edge-editor]')).toBeNull();

        cleanup();

        const editing = render(
            <MapStage
                {...props({
                    editing: {
                        mode: null,
                        edges: { existing: new Set(), onCommit: vi.fn() },
                    },
                })}
            />
        );

        expect(
            editing.container.querySelector('[data-edge-editor]')
        ).not.toBeNull();
    });

    describe('bleed backing', () => {
        it('puts an opaque backing under the sources so the blurred bleed cannot glow through empty cells', () => {
            const { container } = render(<MapStage {...props()} />);

            const backing = container.querySelector('[data-map-backing]');

            const source = container.querySelector('[data-map-bleed-source]');

            expect(backing).not.toBeNull();
            expect(backing?.className).toContain('bg-black');
            expect(
                backing!.compareDocumentPosition(source!) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy();
        });
    });

    describe('hazard FX layer', () => {
        const hazardMap: BattleMapConfig = {
            ...map,
            terrain: {
                '1:1': {
                    kind: 'hazard',
                    label: 'Lava',
                    damage: { dice: '1d6', type: 'fire' },
                },
            },
        };

        const order = (container: HTMLElement) => {
            const all = [...container.querySelectorAll('*')];

            return (sel: string) =>
                all.indexOf(container.querySelector(sel) as Element);
        };

        it('places the canvas after the bleed source, before the grid svg and fog, outside the bleed source', () => {
            const p = props({
                map: hazardMap,
                editing: {
                    mode: null,
                    fog: {
                        mode: 'reveal',
                        revealed: [],
                        visible: new Set(['1:1']),
                        explored: new Set(),
                        dmEditing: false,
                    },
                },
            });

            const { container } = render(<MapStage {...p} />);

            const at = order(container);

            const canvas = container.querySelector('canvas[data-hazard-fx]');

            expect(canvas).not.toBeNull();
            expect(canvas?.closest('[data-map-bleed-source]')).toBeNull();
            expect(at('canvas[data-hazard-fx]')).toBeLessThan(
                at('svg[data-fx-grid]')
            );
            expect(at('canvas[data-hazard-fx]')).toBeLessThan(
                at('[data-fx-participant="hero"]')
            );
        });

        it('player in the fog: a hazard nobody sees is drawn neither by the canvas nor by its SVG stand-in', () => {
            const inFog = (dmView: boolean, visible: string[]) =>
                render(
                    <MapStage
                        {...props({
                            map: hazardMap,
                            editing: {
                                mode: null,
                                dmView,
                                fog: {
                                    mode: 'vision',
                                    revealed: [],
                                    visible: new Set(visible),
                                    explored: new Set(),
                                    dmEditing: false,
                                },
                            },
                        })}
                    />
                ).container;

            const drawn = (c: HTMLElement) =>
                c.querySelector(
                    '[data-terrain="hazard"], [data-hazard-layer], [data-hazard-fx]'
                );

            expect(drawn(inFog(false, []))).toBeNull();
            expect(drawn(inFog(false, ['1:1']))).not.toBeNull();
            expect(drawn(inFog(true, []))).not.toBeNull();
        });

        it('shows the label tags to the DM only, never on a phone', () => {
            const withView = (dmView: boolean, phone = false) => {
                const p = props({ map: hazardMap, view: { round: 2 } });

                p.editing = { ...p.editing, dmView };
                p.layout = { ...p.layout, phone };

                return render(<MapStage {...p} />).container;
            };

            expect(
                withView(true).querySelector('[data-hazard-tag]')
            ).not.toBeNull();

            cleanup();

            expect(
                withView(false).querySelector('[data-hazard-tag]')
            ).toBeNull();

            cleanup();

            expect(
                withView(true, true).querySelector('[data-hazard-tag]')
            ).toBeNull();
        });

        it('drops the SVG flames once the canvas is live', () => {
            const { container } = render(
                <MapStage {...props({ map: hazardMap })} />
            );

            expect(container.querySelector('[data-hazard-flame]')).toBeNull();
        });
    });

    it('is wrapped in React.memo', () => {
        expect((MapStage as unknown as { $$typeof: symbol }).$$typeof).toBe(
            Symbol.for('react.memo')
        );
    });
});
