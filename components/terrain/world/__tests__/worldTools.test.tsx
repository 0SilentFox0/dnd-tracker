// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createWorldEraseTool, createWorldLandStampsTool, createWorldSeaStampsTool } from '@/components/terrain/world/tools/WorldStampTools';
import { createWorldFxTool, createWorldGroundTool, createWorldShapeTool, createWorldWaterTool } from '@/components/terrain/world/tools/WorldTools';
import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { type TerrainToolDef, useTerrainEditor, type WorldToolsState } from '@/lib/hooks/terrain';
import { landObjectTypes, seaObjectTypes } from '@/lib/utils/terrain/world/object-types';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';

const SIZE = { w: 1536, h: 1536 };

const baseState = (patch: Partial<WorldToolsState> = {}): WorldToolsState => ({
    size: 60,
    density: 1,
    shape: 'land',
    ground: 'desert',
    water: 'shallow',
    waterErase: false,
    fx: 'blizzard',
    fxErase: false,
    land: { type: 'forest', pick: 'brush' },
    sea: { type: 'ship', pick: 'random' },
    objectScale: 1,
    eraseSymbols: true,
    eraseNature: true,
    ...patch,
});

const setup = (make: (s: { current: WorldToolsState }) => TerrainToolDef, patch: Partial<WorldToolsState> = {}) => {
    const state = { current: baseState(patch) };

    const scene = emptyWorldScene(SIZE, 'color', 1);

    const masks = worldMaskSet(SIZE);

    const tool = make(state);

    const hook = renderHook(() => useTerrainEditor({ scene, masks, mode: 'world', extraTools: [tool] }));

    act(() => hook.result.current.setTool(tool.id));

    const k = masks.w / SIZE.w;

    const at = (c: Parameters<typeof worldSlot>[0], x: number, y: number) => {
        const s = worldSlot(c);

        return masks.data[s.mask][(Math.floor(y * k) * masks.w + Math.floor(x * k)) * 4 + s.channel];
    };

    const fillLand = (value: number) => {
        const s = worldSlot('land');

        for (let i = 0; i < masks.w * masks.h; i++) masks.data[s.mask][i * 4 + s.channel] = value;
    };

    const click = (x: number, y: number) => {
        act(() => hook.result.current.pointer.down({ x, y }));
        act(() => hook.result.current.pointer.up({ x, y }));
    };

    const drag = (a: [number, number], b: [number, number]) => {
        act(() => hook.result.current.pointer.down({ x: a[0], y: a[1] }));
        act(() => hook.result.current.pointer.move({ x: b[0], y: b[1] }));
        act(() => hook.result.current.pointer.up({ x: b[0], y: b[1] }));
    };

    return { hook, state, masks, at, fillLand, click, drag };
};

describe('world shape tool', () => {
    it('paints land, and sea erases it', () => {
        const t = setup(createWorldShapeTool);

        t.click(700, 700);
        expect(t.at('land', 700, 700)).toBeGreaterThan(200);

        t.state.current = baseState({ shape: 'sea' });
        t.click(700, 700);
        expect(t.at('land', 700, 700)).toBeLessThan(40);
    });
});

describe('world ground tool', () => {
    it('writes nothing over the sea', () => {
        const t = setup(createWorldGroundTool);

        t.click(700, 700);
        expect(t.at('desert', 700, 700)).toBe(0);
    });

    it('paints over land and grass erases every ground channel', () => {
        const t = setup(createWorldGroundTool);

        t.fillLand(255);
        t.click(700, 700);
        expect(t.at('desert', 700, 700)).toBeGreaterThan(100);

        t.state.current = baseState({ ground: 'grass' });
        for (let i = 0; i < 6; i++) t.click(700, 700);
        expect(t.at('desert', 700, 700)).toBeLessThan(10);
    });
});

describe('world ground tool: new grounds', () => {
    it.each(['badlands', 'ash', 'steppe', 'glowmoss', 'crystal', 'necrotic', 'cave'] as const)('%s paints over land only and grass erases it', (ground) => {
        const sea = setup(createWorldGroundTool, { ground });

        sea.click(700, 700);
        expect(sea.at(ground, 700, 700)).toBe(0);

        const t = setup(createWorldGroundTool, { ground });

        t.fillLand(255);
        t.click(700, 700);
        expect(t.at(ground, 700, 700)).toBeGreaterThan(100);

        t.state.current = baseState({ ground: 'grass' });
        for (let i = 0; i < 6; i++) t.click(700, 700);
        expect(t.at(ground, 700, 700)).toBeLessThan(10);
    });
});

describe('world water tool', () => {
    it('writes nothing over land and paints over the sea, one undo step', () => {
        const land = setup(createWorldWaterTool);

        land.fillLand(255);
        land.click(700, 700);
        expect(land.at('shallow', 700, 700)).toBe(0);

        const sea = setup(createWorldWaterTool, { water: 'lagoon' });

        sea.click(700, 700);
        expect(sea.at('lagoon', 700, 700)).toBeGreaterThan(100);

        act(() => sea.hook.result.current.undo());
        expect(sea.at('lagoon', 700, 700)).toBe(0);
    });
});

describe('world fx tool', () => {
    it('paints effects anywhere', () => {
        const t = setup(createWorldFxTool, { fx: 'hell' });

        t.click(700, 700);
        expect(t.at('hell', 700, 700)).toBeGreaterThan(100);
    });
});

describe('land stamps tool', () => {
    it('refuses a symbol on the sea and places it on land', () => {
        const t = setup(createWorldLandStampsTool, { land: { type: 'castle', pick: 'random' } });

        t.click(700, 700);
        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(0);

        t.fillLand(255);
        t.click(700, 700);

        const [stamp] = t.hook.result.current.sceneDraft.stamps;

        expect(stamp).toMatchObject({ t: expect.stringMatching(/castle|palace/), x: 700, y: 700 });
    });

    it('places nothing over the number of objects a scene may be saved with', () => {
        const t = setup(createWorldLandStampsTool, { land: { type: 'castle', pick: 'random' } });

        const full = Array.from({ length: MAX_TERRAIN_STAMPS - 1 }, () => ({ t: 'castle', v: 0, x: 1, y: 1, s: 1, r: 0 }));

        t.fillLand(255);
        act(() => t.hook.result.current.api.updateScene({ stamps: full as never }));
        t.click(700, 700);
        t.click(1100, 1100);

        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(MAX_TERRAIN_STAMPS);
    });

    it('paints the forest density brush only over land', () => {
        const t = setup(createWorldLandStampsTool);

        t.click(700, 700);
        expect(t.at('forest', 700, 700)).toBe(0);

        t.fillLand(255);
        t.click(700, 700);
        expect(t.at('forest', 700, 700)).toBeGreaterThan(100);
    });
});

describe('object size and kind', () => {
    const stampsOf = (t: ReturnType<typeof setup>) => t.hook.result.current.sceneDraft.stamps;

    it.each([
        ['color', 'painted'],
        ['color', 'schematic'],
        ['ink', 'painted'],
        ['ink', 'schematic'],
    ] as const)('places every kind of every type at the asked size: %s %s', (style, look) => {
        for (const [make, key, types] of [
            [createWorldLandStampsTool, 'land', landObjectTypes(style, look)],
            [createWorldSeaStampsTool, 'sea', seaObjectTypes(style)],
        ] as const) {
            const t = setup(make);

            if (key === 'land') t.fillLand(255);

            act(() => t.hook.result.current.api.updateScene({ style, stampLook: look }, { undoable: false }));

            for (const type of types) {
                for (const stamp of type.stamps) {
                    stampVariants(style, stamp).forEach((_, v) => {
                        for (const objectScale of [0.2, 3]) {
                            t.state.current = baseState({ [key]: { type: type.id, pick: { t: stamp, v } }, objectScale });
                            t.click(700, 700);

                            const placed = stampsOf(t).at(-1);

                            expect(placed).toMatchObject({ t: stamp, v });
                            expect(placed?.s).toBeCloseTo(STAMP_CATALOG[style][stamp].baseScale * objectScale);
                        }
                    });
                }
            }
        }
    });

    it.each(['forest', 'mount', 'hills'])('the smallest %s brush places brush-sized objects, one undo step per stroke', (type) => {
        const t = setup(createWorldLandStampsTool, { size: SIZE.w / 400, land: { type, pick: 'brush' } });

        t.fillLand(255);
        t.drag([600, 700], [660, 700]);

        const stamps = stampsOf(t);

        expect(stamps.length).toBeGreaterThan(3);

        for (const s of stamps) {
            const def = STAMP_CATALOG.color[s.t];

            expect(def.footprint * SIZE.w * (s.s / def.baseScale)).toBeLessThan((SIZE.w / 400) * 2.3);
        }

        act(() => t.hook.result.current.undo());
        expect(stampsOf(t)).toHaveLength(0);
        expect(t.hook.result.current.canUndo).toBe(false);
    });

    it('a big hills brush paints the mask', () => {
        const t = setup(createWorldLandStampsTool, { size: SIZE.w / 12, land: { type: 'hills', pick: 'brush' } });

        t.fillLand(255);
        t.click(700, 700);

        expect(stampsOf(t)).toHaveLength(0);
        expect(t.at('hills', 700, 700)).toBeGreaterThan(200);
    });

    it('the schematic look has no hill carpet, so any hills brush places objects', () => {
        const t = setup(createWorldLandStampsTool, { size: SIZE.w / 12, land: { type: 'hills', pick: 'brush' } });

        t.fillLand(255);
        act(() => t.hook.result.current.api.updateScene({ stampLook: 'schematic' }, { undoable: false }));
        t.click(700, 700);

        expect(stampsOf(t).map((s) => s.t)).toEqual(['hill']);
    });
});

describe('a held button', () => {
    const along = (t: ReturnType<typeof setup>, from: number, to: number) => {
        act(() => t.hook.result.current.pointer.down({ x: from, y: 700 }));

        for (let x = from + 4; x <= to; x += 4) act(() => t.hook.result.current.pointer.move({ x, y: 700 }));

        act(() => t.hook.result.current.pointer.up({ x: to, y: 700 }));
    };

    it.each([
        ['land', createWorldLandStampsTool, { land: { type: 'castle', pick: 'random' } }],
        ['sea', createWorldSeaStampsTool, {}],
    ] as const)('places %s symbols side by side as one undo step', (kind, make, patch) => {
        const t = setup(make, patch);

        t.fillLand(kind === 'land' ? 255 : 0);
        along(t, 200, 1300);

        const { stamps } = t.hook.result.current.sceneDraft;

        expect(stamps.length).toBeGreaterThan(3);

        for (let i = 1; i < stamps.length; i++) expect(stamps[i].x - stamps[i - 1].x).toBeGreaterThan(20);

        act(() => t.hook.result.current.undo());

        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(0);
        expect(t.hook.result.current.canUndo).toBe(false);

        act(() => t.hook.result.current.redo());

        expect(t.hook.result.current.sceneDraft.stamps).toEqual(stamps);
    });

    it.each([
        ['shape', createWorldShapeTool, { shape: 'land' }, 'land'],
        ['ground', createWorldGroundTool, { ground: 'desert' }, 'desert'],
        ['water', createWorldWaterTool, { water: 'shallow' }, 'shallow'],
        ['effects', createWorldFxTool, { fx: 'fog' }, 'fog'],
        ['land objects', createWorldLandStampsTool, { land: { type: 'forest', pick: 'brush' } }, 'forest'],
    ] as const)('%s: a slow stroke paints all the way, however short the moves are', (_name, make, patch, channel) => {
        const t = setup(make, { size: 80, ...patch } as Partial<WorldToolsState>);

        if (channel !== 'land' && channel !== 'shallow') t.fillLand(255);

        along(t, 300, 900);

        for (const x of [300, 500, 700, 880]) expect(t.at(channel, x, 700)).toBeGreaterThan(100);

        act(() => t.hook.result.current.undo());

        expect(t.at(channel, 700, 700)).toBe(0);
        expect(t.hook.result.current.canUndo).toBe(false);
    });

    it('a hand that shakes during a click still places one symbol', () => {
        const t = setup(createWorldLandStampsTool, { land: { type: 'castle', pick: 'random' } });

        t.fillLand(255);
        along(t, 700, 712);

        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(1);
    });

    it('erasing symbols together with the nature under them is one undo step', () => {
        const t = setup(createWorldEraseTool);

        const forest = worldSlot('forest');

        t.masks.data[forest.mask].fill(255);
        act(() => t.hook.result.current.api.updateScene({ stamps: [{ t: 'castle', v: 0, x: 700, y: 700, s: 1, r: 0 }] }, { undoable: false }));
        along(t, 600, 800);

        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(0);
        expect(t.at('forest', 700, 700)).toBeLessThan(40);

        act(() => t.hook.result.current.undo());

        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(1);
        expect(t.at('forest', 700, 700)).toBe(255);
        expect(t.hook.result.current.canUndo).toBe(false);
    });
});

describe('world erase tool', () => {
    const withStamps = (t: ReturnType<typeof setup>) => {
        act(() =>
            t.hook.result.current.api.updateScene(
                {
                    stamps: [
                        { t: 'castle', v: 0, x: 700, y: 700, s: 1, r: 0 },
                        { t: 'city', v: 0, x: 720, y: 700, s: 1, r: 0 },
                        { t: 'tower', v: 0, x: 1200, y: 1200, s: 1, r: 0 },
                    ],
                },
                { undoable: false }
            )
        );
    };

    it('removes symbols within the radius as one undo step', () => {
        const t = setup(createWorldEraseTool, { size: 60 });

        withStamps(t);
        t.drag([690, 700], [715, 700]);

        expect(t.hook.result.current.sceneDraft.stamps.map((s) => s.t)).toEqual(['tower']);

        act(() => t.hook.result.current.undo());
        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(3);
        expect(t.hook.result.current.canUndo).toBe(false);
    });

    it('erases forest and mountains, and honours the switches', () => {
        const t = setup(createWorldLandStampsTool);

        t.fillLand(255);
        t.click(700, 700);
        expect(t.at('forest', 700, 700)).toBeGreaterThan(100);

        const e = setup(createWorldEraseTool, { eraseNature: true });

        const s = worldSlot('forest');

        e.masks.data[s.mask].fill(255);
        e.click(700, 700);
        expect(e.at('forest', 700, 700)).toBeLessThan(40);

        const off = setup(createWorldEraseTool, { eraseNature: false, eraseSymbols: false });

        off.masks.data[s.mask].fill(255);
        off.click(700, 700);
        expect(off.at('forest', 700, 700)).toBe(255);
    });
});

describe('Alt erases in brush tools', () => {
    it('Alt stroke on water erases instead of painting, and a plain stroke paints', () => {
        const t = setup(createWorldWaterTool);

        const stroke = (alt: boolean) => {
            act(() => t.hook.result.current.pointer.down({ x: 700, y: 700, alt }));
            act(() => t.hook.result.current.pointer.up({ x: 700, y: 700, alt }));
        };

        stroke(false);
        expect(t.at('shallow', 700, 700)).toBeGreaterThan(100);

        for (let i = 0; i < 6; i++) stroke(true);
        expect(t.at('shallow', 700, 700)).toBeLessThan(10);
    });
});

describe('a click with the smallest object size', () => {
    it('places one symbol however the hand trembles, and a drag still places more', () => {
        const t = setup(createWorldLandStampsTool, { land: { type: 'castle', pick: { t: 'castle', v: 0 } }, objectScale: 0.2 });

        const full = STAMP_CATALOG.color.castle.footprint * SIZE.w;

        const stamps = () => t.hook.result.current.sceneDraft.stamps;

        t.fillLand(255);
        t.drag([600, 700], [600 + full * 0.5, 700]);
        expect(stamps()).toHaveLength(1);

        t.drag([600, 900], [600 + full * 1.5, 900]);
        expect(stamps()).toHaveLength(3);
    });
});
