import { describe, expect, it, type Mock, vi } from 'vitest';

import { buildPaletteGroups } from '../palette-groups';

import type { MapModeUi } from '@/components/battle/modes';
import type { BattleMapScene } from '@/lib/hooks/battle';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';

const LABELS = {
    place: 'Place',
    draw: 'Draw',
    edges: 'Edges',
    environment: 'Environment',
    look: 'Look',
    map: 'Map',
    mode: 'Mode',
};

const ALL: DmToolId[] = [
    'place',
    'wall',
    'difficult',
    'hazard',
    'erase',
    'barrier',
    'eraseZone',
    'edgeWall',
    'edgeBars',
    'edgeErase',
    'edgeBreak',
    'edgeRestore',
    'fog',
    'background',
    'motion',
    'updateMap',
    'modeTools',
];

const SIMPLE: DmToolId[] = ['place', 'wall', 'difficult', 'hazard', 'erase'];

const tool = (over: object = {}) =>
    ({
        active: false,
        toggle: vi.fn(),
        close: vi.fn(),
        ...over,
    }) as { active: boolean; toggle: Mock; close: Mock; selectBrush: Mock };

function scene(over: Partial<BattleMapScene> = {}) {
    return {
        map: { cols: 4, rows: 4, background: null, opacity: 0.3 },
        edgesLinked: false,
        placement: tool(),
        terrainTool: tool({
            brush: { kind: 'wall' },
            selectBrush: vi.fn(),
        }),
        fogTool: tool(),
        backgroundTool: tool(),
        motionTool: tool(),
        mapUpdate: { available: true, pending: false, run: vi.fn() },
        modeTools: null,
        lookTool: null,
        ...over,
    } as unknown as BattleMapScene;
}

const ctx = (
    shown: DmToolId[],
    over: Partial<{ phone: boolean; touch: boolean; ui: MapModeUi }> = {}
) => ({
    shown: new Set(shown),
    phone: false,
    touch: false,
    ui: null as MapModeUi | null,
    labels: LABELS,
    hints: { edge: () => undefined, upToDate: 'up to date' },
    ...over,
});

const ids = (groups: ReturnType<typeof buildPaletteGroups>) =>
    groups.map((g) => g.id);

describe('buildPaletteGroups', () => {
    it('simple mode keeps place and draw only', () => {
        const groups = buildPaletteGroups(scene(), ctx(SIMPLE));

        expect(ids(groups)).toEqual(['place', 'draw']);
        expect(groups[1].items.map((i) => i.id)).toEqual([
            'wall',
            'difficult',
            'hazard',
            'erase',
        ]);
    });

    it('advanced mode adds zones to draw, then edges, environment and map', () => {
        const groups = buildPaletteGroups(scene(), ctx(ALL));

        expect(ids(groups)).toEqual([
            'place',
            'draw',
            'edges',
            'environment',
            'map',
        ]);
        expect(groups[1].items.map((i) => i.id)).toContain('barrier');
        expect(groups[2].items.map((i) => i.id)).toEqual([
            'edgeWall',
            'edgeBars',
            'edgeErase',
            'edgeBreak',
            'edgeRestore',
        ]);
        expect(groups[3].items.map((i) => i.id)).toEqual(['fog']);
        expect(groups[4].items.map((i) => i.id)).toEqual([
            'background',
            'motion',
            'updateMap',
        ]);
    });

    it('drops edges on touch devices', () => {
        expect(
            ids(buildPaletteGroups(scene(), ctx(ALL, { touch: true })))
        ).not.toContain('edges');
    });

    it('marks the active brush and its group', () => {
        const terrainTool = tool({
            active: true,
            brush: { kind: 'hazard' },
            selectBrush: vi.fn(),
        });

        const draw = buildPaletteGroups(
            scene({ terrainTool } as never),
            ctx(SIMPLE)
        ).find((g) => g.id === 'draw');

        expect(draw?.active).toBe(true);
        expect(draw?.items.filter((i) => i.active).map((i) => i.id)).toEqual([
            'hazard',
        ]);
    });

    it('selecting an idle brush picks it, selecting the active one closes', () => {
        const terrainTool = tool({
            active: true,
            brush: { kind: 'wall' },
            selectBrush: vi.fn(),
        });

        const draw = buildPaletteGroups(
            scene({ terrainTool } as never),
            ctx(SIMPLE)
        ).find((g) => g.id === 'draw');

        draw?.items.find((i) => i.id === 'hazard')?.onSelect();
        expect(terrainTool.selectBrush).toHaveBeenCalledWith('hazard');

        draw?.items.find((i) => i.id === 'wall')?.onSelect();
        expect(terrainTool.close).toHaveBeenCalled();
    });

    it('disables edge items with the hint', () => {
        const edges = buildPaletteGroups(scene(), {
            ...ctx(ALL),
            hints: {
                edge: (id: DmToolId) => (id === 'edgeWall' ? 'linked' : undefined),
                upToDate: 'x',
            },
        }).find((g) => g.id === 'edges');

        const wall = edges?.items.find((i) => i.id === 'edgeWall');

        expect([wall?.disabled, wall?.disabledHint]).toEqual([true, 'linked']);
        expect(edges?.items.find((i) => i.id === 'edgeBreak')?.disabled).toBe(
            false
        );
    });

    it('disables map update when nothing is available or while pending', () => {
        const items = (mapUpdate: object) =>
            buildPaletteGroups(
                scene({ mapUpdate } as never),
                ctx(ALL)
            )
                .find((g) => g.id === 'map')
                ?.items.find((i) => i.id === 'updateMap');

        expect(
            items({ available: false, pending: false, run: vi.fn() })?.disabled
        ).toBe(true);
        expect(
            items({ available: true, pending: true, run: vi.fn() })?.disabled
        ).toBe(true);
        expect(
            items({ available: true, pending: false, run: vi.fn() })?.disabled
        ).toBe(false);
    });

    it('omits groups whose tools are missing', () => {
        const groups = buildPaletteGroups(
            scene({
                fogTool: null,
                backgroundTool: null,
                motionTool: null,
                mapUpdate: null,
            } as never),
            ctx(ALL)
        );

        expect(ids(groups)).toEqual(['place', 'draw', 'edges']);
    });

    it('hides draw and edges for a mode that hides terrain and carries the mode toolbar', () => {
        const Toolbar = () => null;

        const groups = buildPaletteGroups(
            scene({
                modeTools: { raw: {}, toolActive: true, paletteOpen: false },
            } as never),
            ctx(['place', 'modeTools'], {
                ui: { hidesTerrain: true, Toolbar } as never,
            })
        );

        expect(ids(groups)).toEqual(['place', 'mode']);
        expect(groups[1].custom).toBeTruthy();
        expect(groups[1].active).toBe(true);
    });
});
