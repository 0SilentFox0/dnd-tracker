// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type {
    LookController,
    LookToolState,
    LookToolStateValue,
} from '../types';
import { useLook } from '../useLook';

import { LOOK_LIGHT_PRESETS, LOOK_LIMITS } from '@/lib/constants/battle';
import { lookFloorGrid } from '@/lib/utils/battle/look/paint';
import type { MapLight, MapLook } from '@/types/battle/grid';

const GRID = { cols: 10, rows: 10 };

const BASE: MapLook = { floor: 1, wall: 'stone' };

function setup({
    look = BASE,
    lights = [],
    state = {},
}: {
    look?: MapLook | null;
    lights?: MapLight[];
    state?: Partial<LookToolStateValue>;
} = {}) {
    const controller: LookController = {
        look: look ?? undefined,
        lights,
        setLook: vi.fn(),
        setLights: vi.fn(),
    };

    const toolState: LookToolState = {
        state: {
            tool: 'paint',
            paint: { brush: 'cell', floor: 7 },
            zoneFrom: null,
            pendingLight: null,
            ...state,
        },
        open: vi.fn(),
        patch: vi.fn(),
    };

    const hook = renderHook(() =>
        useLook({ controller, grid: GRID, toolState })
    );

    return { ...hook, controller, toolState };
}

describe('useLook', () => {
    it('a cell stroke sends the painted look through setLook', () => {
        const { result, controller } = setup();

        act(() => result.current.stroke.commit([{ x: 2, y: 3 }]));

        const [next, onSettled] = vi.mocked(controller.setLook).mock.calls[0];

        expect(next?.paint).toBeDefined();
        expect(next?.floor).toBe(BASE.floor);
        expect(onSettled).toBeTypeOf('function');
    });

    it('falls back to the default look when the controller has none', () => {
        const { result } = setup({ look: null });

        expect(result.current.current.floor).toBeTypeOf('number');
    });

    it('one painted cell of a map without a look leaves every other cell to the map', () => {
        const { result, controller } = setup({ look: null });

        act(() => result.current.stroke.commit([{ x: 2, y: 3 }]));

        const floorAt = lookFloorGrid(vi.mocked(controller.setLook).mock.calls[0][0]!);

        expect(floorAt(2, 3)).toBe(7);
        expect(floorAt(0, 0)).toBe(0);
    });

    it('filling a map without a look also gives its walls a material', () => {
        const { result, controller } = setup({ look: null });

        act(() => result.current.fillAll());

        expect(controller.setLook).toHaveBeenCalledWith(
            expect.objectContaining({ floor: 7, wall: 'stone' })
        );
    });

    it('fillAll replaces floor and clears paint and zones', () => {
        const { result, controller } = setup({
            look: { ...BASE, paint: { w: 1, h: 1, cells: [] } as never, zones: [] },
            state: { paint: { brush: 'cell', floor: 7 } },
        });

        act(() => result.current.fillAll());

        expect(controller.setLook).toHaveBeenCalledWith({
            ...BASE,
            floor: 7,
            paint: undefined,
            zones: [],
        });
    });

    it('pickFloor never fills the map', () => {
        const { result, controller, toolState } = setup();

        act(() => result.current.pickFloor(4));

        expect(controller.setLook).not.toHaveBeenCalled();
        expect(toolState.open).toHaveBeenCalledWith({
            tool: 'paint',
            paint: { brush: 'cell', floor: 4 },
        });
    });

    it('pickWall clears zones and reset clears the look', () => {
        const { result, controller } = setup();

        act(() => result.current.pickWall('brick'));
        act(() => result.current.reset());

        expect(controller.setLook).toHaveBeenNthCalledWith(1, {
            ...BASE,
            wall: 'brick',
            zones: [],
        });
        expect(controller.setLook).toHaveBeenNthCalledWith(2, null);
    });

    it('a zone needs two clicks and produces a rectangle', () => {
        const first = setup({ state: { paint: { brush: 'zone', floor: 7 } } });

        act(() => first.result.current.clickZone({ x: 4, y: 5 }));

        expect(first.toolState.patch).toHaveBeenCalledWith({
            zoneFrom: { x: 4, y: 5 },
        });
        expect(first.controller.setLook).not.toHaveBeenCalled();

        const second = setup({
            state: {
                paint: { brush: 'zone', floor: 7 },
                zoneFrom: { x: 4, y: 5 },
            },
        });

        act(() => second.result.current.clickZone({ x: 2, y: 6 }));

        const [next] = vi.mocked(second.controller.setLook).mock.calls[0];

        const floorAt = lookFloorGrid(next as MapLook);

        expect([floorAt(2, 5), floorAt(4, 6)]).toEqual([7, 7]);
        expect([floorAt(1, 5), floorAt(5, 6), floorAt(3, 7)]).toEqual([1, 1, 1]);
        expect(second.toolState.patch).toHaveBeenCalledWith({ zoneFrom: null });
    });

    it('clickZone ignores other brushes', () => {
        const { result, controller, toolState } = setup();

        act(() => result.current.clickZone({ x: 1, y: 1 }));

        expect(toolState.patch).not.toHaveBeenCalled();
        expect(controller.setLook).not.toHaveBeenCalled();
    });

    describe('clickLight', () => {
        const pendingLight = { ...LOOK_LIGHT_PRESETS.torch };

        it('places a torch when no preset was picked yet', () => {
            const { result, controller } = setup();

            act(() => result.current.clickLight({ x: 1, y: 1 }));

            expect(controller.setLights).toHaveBeenCalledWith([
                { ...LOOK_LIGHT_PRESETS.torch, x: 1, y: 1 },
            ]);
        });

        it('adds a lamp on an empty cell', () => {
            const { result, controller } = setup({
                state: { tool: 'light', pendingLight },
            });

            act(() => result.current.clickLight({ x: 1, y: 1 }));

            expect(controller.setLights).toHaveBeenCalledWith([
                { ...pendingLight, x: 1, y: 1 },
            ]);
        });

        it('removes the lamp already on that cell', () => {
            const existing = { ...pendingLight, x: 1, y: 1 };

            const other = { ...pendingLight, x: 3, y: 3 };

            const { result, controller } = setup({
                lights: [existing, other],
                state: { tool: 'light', pendingLight },
            });

            act(() => result.current.clickLight({ x: 1, y: 1 }));

            expect(controller.setLights).toHaveBeenCalledWith([other]);
        });

        it('caps the lamp count, dropping the oldest', () => {
            const full = Array.from({ length: LOOK_LIMITS.lookLights }, (_, i) => ({
                ...pendingLight,
                x: i % 10,
                y: Math.floor(i / 10),
            }));

            const { result, controller } = setup({
                lights: full,
                state: { tool: 'light', pendingLight },
            });

            act(() => result.current.clickLight({ x: 9, y: 9 }));

            const [next] = vi.mocked(controller.setLights).mock.calls[0];

            expect(next).toHaveLength(LOOK_LIMITS.lookLights);
            expect(next[next.length - 1]).toMatchObject({ x: 9, y: 9 });
            expect(next[0]).toEqual(full[1]);
        });
    });

    it('selectPreset opens the light tool with that preset', () => {
        const { result, toolState } = setup();

        act(() => result.current.light.selectPreset('moon'));

        expect(toolState.open).toHaveBeenCalledWith({
            tool: 'light',
            pendingLight: { ...LOOK_LIGHT_PRESETS.moon },
        });
    });
});
