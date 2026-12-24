// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createWorldEraseTool, createWorldLandStampsTool, createWorldSeaStampsTool } from '../WorldStampTools';
import { createWorldFxTool, createWorldGroundTool, createWorldShapeTool, createWorldWaterTool } from '../WorldTools';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { type TerrainToolDef, useTerrainEditor, type WorldToolsState } from '@/lib/hooks/terrain';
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
    landStamp: 'forest',
    seaStamp: '',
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
        const t = setup(createWorldLandStampsTool, { landStamp: 'castle' });

        t.click(700, 700);
        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(0);

        t.fillLand(255);
        t.click(700, 700);

        const [stamp] = t.hook.result.current.sceneDraft.stamps;

        expect(stamp).toMatchObject({ t: 'castle', x: 700, y: 700 });
    });

    it('places nothing over the number of objects a scene may be saved with', () => {
        const t = setup(createWorldLandStampsTool, { landStamp: 'castle' });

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

describe('sea stamps tool', () => {
    const hasSea = stampVariants('color', 'ship').length > 0;

    it.skipIf(hasSea)('has nothing to place until sea categories exist', () => {
        const t = setup(createWorldSeaStampsTool, { seaStamp: 'ship' });

        t.click(700, 700);
        expect(t.hook.result.current.sceneDraft.stamps).toHaveLength(0);
    });
});

describe('a held button', () => {
    const along = (t: ReturnType<typeof setup>, from: number, to: number) => {
        act(() => t.hook.result.current.pointer.down({ x: from, y: 700 }));

        for (let x = from + 4; x <= to; x += 4) act(() => t.hook.result.current.pointer.move({ x, y: 700 }));

        act(() => t.hook.result.current.pointer.up({ x: to, y: 700 }));
    };

    it.each([
        ['land', createWorldLandStampsTool, { landStamp: 'castle' }],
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
        ['land objects', createWorldLandStampsTool, { landStamp: 'forest' }, 'forest'],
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
        const t = setup(createWorldLandStampsTool, { landStamp: 'castle' });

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
