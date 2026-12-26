import { describe, expect, it, vi } from 'vitest';

import { createSettlementTools, ERASE_TOOL_ID, PLACE_TOOL_ID } from '../settlementTools';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { DEFAULT_SETTLEMENT_TOOL_STATE, type SettlementToolState } from '@/lib/hooks/terrain-location';
import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { alpha, bare, dry } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement, TerrainScene } from '@/types/maps/terrain';

const key = (k: string, extra: Partial<KeyboardEvent> = {}) => ({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...extra }) as KeyboardEvent;

function setup(settlement: Settlement, state: Partial<SettlementToolState> = {}, tool = PLACE_TOOL_ID, painted: { materials?: string[]; maskSet?: MaskSet } = {}) {
    let scene: TerrainScene = { ...emptyLocationScene({ w: 1400, h: 1000 }, 1), settlement, materials: painted.materials ?? [] };

    const ref = { current: { ...DEFAULT_SETTLEMENT_TOOL_STATE, ...state } };

    const set = vi.fn((p: Partial<SettlementToolState>) => {
        ref.current = { ...ref.current, ...p };
    });

    const setGhost = vi.fn();

    const setStatus = vi.fn();

    const updateScene = vi.fn((patch: Partial<TerrainScene>) => {
        scene = { ...scene, ...patch };
    });

    const api = {
        get scene() {
            return scene;
        },
        tool,
        updateScene,
        maskSet: painted.maskSet,
    } as unknown as TerrainEditorApi;

    const tools = createSettlementTools({ ref, set, setGhost, setStatus }, (fn) => fn());

    return { tools, api, ref, set, setGhost, setStatus, updateScene, scene: () => scene };
}

const free = (s: Settlement, brush: 'hs') => {
    for (let x = 200; x < 1200; x += 40) {
        for (let y = 150; y < 850; y += 40) {
            const b = makeBundle(s, brush, x, y, DEFAULT_SETTLEMENT_TOOL_STATE, { seed: 1 });

            if (b && !validate(s, b)) return { x, y };
        }
    }

    throw new Error('no free spot');
};

const click = (t: ReturnType<typeof setup>, p: { x: number; y: number }, alt = false) => {
    t.tools.place.onPointer('down', { ...p, alt }, t.api);
    t.tools.place.onPointer('up', { ...p, alt }, t.api);
};

describe('settlement place tool', () => {
    const base = bare(alpha());

    it('a click on free ground commits one bundle and advances the variant seed', () => {
        const t = setup(base);

        const p = free(base, 'hs');

        click(t, p);

        expect(t.updateScene).toHaveBeenCalledTimes(1);
        expect(t.scene().settlement!.houses.length).toBeGreaterThan(0);
        expect(t.ref.current.vseed).toBe(2);
    });

    it.each(['hs', 'tree'] as const)('a held button lines %s up along the way as one undo step', (brush) => {
        const s = { ...dry(base), houses: [], trees: [], roads: [], fields: [], yards: [], lots: [], decor: [], wallPoly: null } as unknown as Settlement;

        const t = setup(s, { brush });

        const count = () => t.scene().settlement!.houses.filter((h) => h.kind === 'house').length + (brush === 'tree' ? t.scene().settlement!.trees.length : 0);

        t.tools.place.onPointer('down', { x: 300, y: 500 }, t.api);

        for (let x = 303; x <= 900; x += 3) t.tools.place.onPointer('move', { x, y: 500 }, t.api);

        const drawn = count();

        t.tools.place.onPointer('up', { x: 900, y: 500 }, t.api);

        expect(drawn).toBeGreaterThan(4);
        expect(count()).toBe(drawn);

        const calls = t.updateScene.mock.calls as unknown as [Partial<TerrainScene>, { undoable?: boolean; before?: Partial<TerrainScene> } | undefined][];

        expect(calls.filter(([, o]) => o?.undoable !== false)).toEqual([[{ settlement: t.scene().settlement }, { before: { settlement: s } }]]);
    });

    it('a press that slips places a single building where it began', () => {
        const s = { ...dry(base), houses: [], trees: [], roads: [], fields: [], yards: [], lots: [], decor: [], wallPoly: null } as unknown as Settlement;

        const t = setup(s, { brush: 'tavern' });

        t.tools.place.onPointer('down', { x: 500, y: 500 }, t.api);
        t.tools.place.onPointer('move', { x: 560, y: 500 }, t.api);
        t.tools.place.onPointer('up', { x: 560, y: 500 }, t.api);

        expect(t.updateScene).toHaveBeenCalledTimes(1);
        expect(Math.abs(t.scene().settlement!.houses[0].x - 500)).toBeLessThan(40);
    });

    it('refuses on a road with a reason, and alt forces the placement', () => {
        const road = base.roads[0].pts[Math.floor(base.roads[0].pts.length / 2)];

        const t = setup(base, { brush: 'tavern' });

        const p = { x: road[0], y: road[1] };

        click(t, p);

        expect(t.updateScene).not.toHaveBeenCalled();
        expect(t.setStatus).toHaveBeenLastCalledWith(expect.any(String));

        click(t, p, true);

        expect(t.updateScene).toHaveBeenCalledTimes(1);
    });

    it('a watermill far from water is refused even with alt', () => {
        const s = dry(base);

        const t = setup(s, { brush: 'watermill' });

        click(t, { x: 700, y: 500 }, true);

        expect(t.updateScene).not.toHaveBeenCalled();
        expect(t.setStatus).toHaveBeenLastCalledWith('needWater');
    });

    it('painted water counts: a dock stands at it, a house does not stand in it', () => {
        const s = bare(dry(base));

        const maskSet = createMaskSet(700, 500, 1);

        paintDab(maskSet, 0, { x: 350, y: 250, radius: 60, softness: 0, strength: 1 }, 'paint');

        const dock = setup(s, { brush: 'dock' }, PLACE_TOOL_ID, { materials: ['river'], maskSet });

        dock.tools.place.onHover?.({ x: 700, y: 360 }, dock.api);
        expect(dock.setGhost).toHaveBeenLastCalledWith(expect.objectContaining({ reason: null }));
        click(dock, { x: 700, y: 360 });
        expect(dock.scene().settlement?.docks).toHaveLength(1);

        const house = setup(s, { brush: 'hs' }, PLACE_TOOL_ID, { materials: ['river'], maskSet });

        click(house, { x: 700, y: 500 });
        expect(house.setStatus).toHaveBeenLastCalledWith('water');
        expect(house.scene().settlement?.houses).toHaveLength(0);
    });

    it('a group stroke commits live without history and records exactly one undo step', () => {
        const t = setup(base, { brush: 'mix', mode: 'group', rad: 120 });

        t.tools.place.onPointer('down', { x: 700, y: 500 }, t.api);

        for (let i = 1; i <= 10; i++) t.tools.place.onPointer('move', { x: 700 + i * 60, y: 500 }, t.api);

        t.tools.place.onPointer('up', { x: 1300, y: 500 }, t.api);

        const calls = t.updateScene.mock.calls as unknown as [Partial<TerrainScene>, { undoable?: boolean; before?: Partial<TerrainScene> } | undefined][];

        const live = calls.filter(([, o]) => o?.undoable === false);

        const final = calls.filter(([, o]) => o?.before);

        expect(live.length).toBeGreaterThan(1);
        expect(final).toHaveLength(1);
        expect(final[0][1]!.before!.settlement).toBe(base);
        expect(t.scene().settlement!.houses.length).toBeGreaterThan(0);
    });

    it('a group stroke that places nothing records no step', () => {
        const t = setup(base, { brush: 'mix', mode: 'group', rad: 20 });

        t.tools.place.onPointer('down', { x: -500, y: -500 }, t.api);
        t.tools.place.onPointer('up', { x: -500, y: -500 }, t.api);

        expect(t.updateScene).not.toHaveBeenCalled();
    });

    it('R rotates by a quarter turn, Shift+R by 15 degrees, V and G switch variant and mode', () => {
        const t = setup(base);

        expect(t.tools.onKey(key('r'), t.api)).toBe(true);
        expect(t.ref.current.rot).toBeCloseTo(Math.PI / 2);

        t.tools.onKey(key('R', { shiftKey: true }), t.api);

        expect(t.ref.current.rot).toBeCloseTo(Math.PI / 2 + Math.PI / 12);

        t.tools.onKey(key('v'), t.api);

        expect(t.ref.current.vseed).toBe(2);

        expect(t.tools.onKey(key('g'), t.api)).toBe(false);

        t.tools.onKey(key('q'), t.api);

        expect(t.ref.current.mode).toBe('group');
        expect(t.tools.onKey(key('z', { metaKey: true }), t.api)).toBe(false);
        expect(t.tools.onKey(key('r', { ctrlKey: true }), t.api)).toBe(false);
    });

    it('Escape cancels a wall drag and is swallowed only then', () => {
        const t = setup(base, { brush: 'wall' });

        expect(t.tools.onKey(key('Escape'), t.api)).toBe(false);

        t.tools.place.onPointer('down', { x: 300, y: 300 }, t.api);
        t.tools.place.onPointer('move', { x: 500, y: 300 }, t.api);

        expect(t.tools.onKey(key('Escape'), t.api)).toBe(true);

        t.tools.place.onPointer('up', { x: 500, y: 300 }, t.api);

        expect(t.updateScene).not.toHaveBeenCalled();
    });

    it('a wall drag commits a run with towers; a short one does nothing', () => {
        const t = setup(base, { brush: 'wall' });

        t.tools.place.onPointer('down', { x: 300, y: 300 }, t.api);
        t.tools.place.onPointer('move', { x: 600, y: 300 }, t.api);
        t.tools.place.onPointer('up', { x: 600, y: 300 }, t.api);

        expect(t.scene().settlement!.uwalls).toHaveLength(1);
        expect(t.scene().settlement!.utowers.length).toBeGreaterThan(1);
    });

    it('hover builds a ghost with the reason, and leaving clears it', () => {
        const t = setup(base);

        const p = free(base, 'hs');

        t.tools.place.onHover!(p, t.api);

        expect(t.setGhost).toHaveBeenLastCalledWith(expect.objectContaining({ reason: null, bundle: expect.anything() }));

        t.tools.place.onHover!(null, t.api);

        expect(t.setGhost).toHaveBeenLastCalledWith(null);
    });

    it('shows no ghost, and so no refusal, while the cursor is off the settlement', () => {
        const t = setup(base);

        t.tools.place.onHover!({ x: -40, y: -40 }, t.api);

        expect(t.setGhost).toHaveBeenLastCalledWith(null);
        expect(t.setGhost).not.toHaveBeenCalledWith(expect.objectContaining({ reason: expect.anything() }));
    });

    it('does nothing without a settlement', () => {
        const t = setup(base);

        t.api.scene.settlement = undefined;

        click(t, { x: 500, y: 500 });

        expect(t.updateScene).not.toHaveBeenCalled();
    });
});

describe('settlement erase tool', () => {
    const s = alpha();

    it('writes one undo step for a stroke that erased something', () => {
        const t = setup(s, {}, ERASE_TOOL_ID);

        const h = s.houses[0];

        t.tools.erase.onPointer('down', { x: h.x, y: h.y }, t.api);
        t.tools.erase.onPointer('up', { x: h.x, y: h.y }, t.api);

        const calls = t.updateScene.mock.calls as unknown as [unknown, { before?: { settlement: Settlement } } | undefined][];

        expect(calls.filter(([, o]) => o?.before)).toHaveLength(1);
        expect(calls.find(([, o]) => o?.before)![1]!.before!.settlement).toBe(s);
        expect(t.scene().settlement!.houses.length).toBeLessThan(s.houses.length);
    });

    it('a stroke with no hits writes nothing', () => {
        const t = setup(s, {}, ERASE_TOOL_ID);

        t.tools.erase.onPointer('down', { x: -900, y: -900 }, t.api);
        t.tools.erase.onPointer('up', { x: -900, y: -900 }, t.api);

        expect(t.updateScene).not.toHaveBeenCalled();
    });

    it('its cursor is the dashed erase ring', () => {
        const t = setup(s, { rad: 80 }, ERASE_TOOL_ID);

        expect(t.tools.erase.cursor!(t.api)).toEqual({ size: 40, dashed: true });
    });
});

describe('settlement erase tool in the painted look', () => {
    const house = (id: number, x: number, y: number) => ({ ...alpha().houses[0], id, x, y, u: undefined, g: undefined, parts: undefined, wings: [], post: undefined, a: 0 });

    const scene = () => {
        const base = bare(alpha());

        return { ...base, trees: [], decor: [], houses: [house(901, 400, 300), house(902, 400, 340)] } as Settlement;
    };

    const run = (look: 'painted' | 'schematic', point: { x: number; y: number }) => {
        const t = setup(scene(), { rad: 4 }, ERASE_TOOL_ID);

        const api = Object.assign(Object.create(Object.getPrototypeOf(t.api)), t.api, {}) as TerrainEditorApi;

        Object.defineProperty(api, 'scene', { get: () => ({ ...t.scene(), stampLook: look }) });
        t.tools.erase.onPointer('down', point, api);

        return t.scene().settlement!.houses.map((h) => h.id);
    };

    it('a click on the roof of the front house erases it, not the one behind', () => {
        const k = 1400 / scene().w;

        const front = scene().houses[1];

        const ids = run('painted', { x: front.x * k, y: (front.y - 22) * k });

        expect(ids).toContain(901);
        expect(ids).not.toContain(902);
    });

    it('the same click above the footprint does nothing in the schematic look', () => {
        const k = 1400 / scene().w;

        const front = scene().houses[1];

        expect(run('schematic', { x: front.x * k, y: (front.y - 22) * k })).toEqual([901, 902]);
    });
});

describe('settlement erase tool: pick without an erasable object', () => {
    it('a click on a generated wall falls back to the radius erase', () => {
        const b = bare(alpha());

        const s = {
            ...b,
            trees: [],
            decor: [],
            houses: [],
            opts: { ...b.opts, wall: true },
            wallPoly: [[300, 200], [500, 200], [500, 400], [300, 400]],
            roads: [{ id: 800, pts: [[350, 402], [450, 402]], w: 4, kind: 'dirt' }],
        } as unknown as Settlement;

        const t = setup(s, { rad: 60, eraseRoads: true }, ERASE_TOOL_ID);

        const api = Object.assign(Object.create(Object.getPrototypeOf(t.api)), t.api, {}) as TerrainEditorApi;

        Object.defineProperty(api, 'scene', { get: () => ({ ...t.scene(), stampLook: 'painted' as const }) });

        const k = 1400 / s.w;

        t.tools.erase.onPointer('down', { x: 400 * k, y: 400 * k }, api);

        expect(t.scene().settlement!.roads).toHaveLength(0);
    });
});
