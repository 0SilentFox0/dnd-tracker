import { beforeEach, describe, expect, it, vi } from 'vitest';

const paintBase = vi.fn();

const paintTop = vi.fn();

const paintTopPainted = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/settlement/paint-base', () => ({ paintBase: (...a: unknown[]) => paintBase(...a) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/paint-top', () => ({ paintTop: (...a: unknown[]) => paintTop(...a) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/painted/paint-top', () => ({ paintTopPainted: (...a: unknown[]) => paintTopPainted(...a) }));

import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { createSettlementPass } from '@/lib/utils/canvas/terrain/settlement/pass';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene } from '@/types/terrain';

function mockGl() {
    const calls: { name: string; args: unknown[] }[] = [];

    const gl = new Proxy({} as Record<string, unknown>, {
        get(target, prop: string) {
            if (prop in target) return target[prop];

            if (/^[A-Z_0-9]+$/.test(prop)) return 1;

            return (...args: unknown[]) => {
                calls.push({ name: prop, args });

                return prop === 'getShaderParameter' || prop === 'getProgramParameter' ? true : {};
            };
        },
    }) as unknown as WebGL2RenderingContext;

    return { gl, calls };
}

function setup() {
    const { gl, calls } = mockGl();

    const f = mockFactory();

    const pass = createSettlementPass(gl, {} as WebGLVertexArrayObject, f.createCanvas)!;

    return { pass, calls, made: f.made, canvases: f };
}

const view = { x: 0, y: 0, zoom: 0.3 };

const frame = { w: 800, h: 570, view, time: 0 };

const sceneOf = (patch: Partial<TerrainScene['settlement'] & object> = {}, style: TerrainScene['style'] = 'color'): TerrainScene => {
    const base = { ...emptyLocationScene({ w: 4096, h: 2926 }, 7), stampLook: 'schematic' as const };

    return { ...base, style, settlement: { ...base.settlement!, ...patch } };
};

beforeEach(() => {
    paintBase.mockClear();
    paintTop.mockClear();
    paintTopPainted.mockClear();
});

describe('SettlementPass', () => {
    it('repaints only the top layer when just the houses change', () => {
        const { pass } = setup();

        const a = sceneOf();

        pass.setScene(a, new Map());
        pass.draw(frame);
        expect(paintBase).toHaveBeenCalledTimes(1);
        expect(paintTop).toHaveBeenCalledTimes(1);

        pass.setScene({ ...a, settlement: { ...a.settlement!, houses: [] } }, new Map());
        pass.draw(frame);
        expect(paintBase).toHaveBeenCalledTimes(1);
        expect(paintTop).toHaveBeenCalledTimes(2);
    });

    it('repaints both layers when the roads change', () => {
        const { pass } = setup();

        const a = sceneOf();

        pass.setScene(a, new Map());
        pass.draw(frame);
        pass.setScene({ ...a, settlement: { ...a.settlement!, roads: [] } }, new Map());
        pass.draw(frame);
        expect(paintBase).toHaveBeenCalledTimes(2);
        expect(paintTop).toHaveBeenCalledTimes(2);
    });

    it('repaints both layers and rebuilds the roof textures when the style changes', () => {
        const { pass } = setup();

        const a = sceneOf();

        pass.setScene(a, new Map());
        pass.draw(frame);
        pass.setScene({ ...a, style: 'ink' }, new Map());
        pass.draw(frame);
        expect(paintBase).toHaveBeenCalledTimes(2);
        expect(paintTop).toHaveBeenCalledTimes(2);
    });

    it('repaints when a ground hook is installed', () => {
        const { pass } = setup();

        pass.setScene(sceneOf(), new Map());
        pass.draw(frame);
        pass.setGround(() => {});
        pass.draw(frame);
        expect(paintBase).toHaveBeenCalledTimes(2);
    });

    it('passes the ground cut to paintBase and keeps the water field until the stroke settles', () => {
        const { pass } = setup();

        const cut = () => {};

        pass.setScene(sceneOf(), new Map());
        pass.draw(frame);
        pass.setGround(() => {}, { mask: new Uint8Array(4), w: 2, h: 2 }, { cut, settled: false });
        pass.draw(frame);
        expect(paintBase).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ cut }));
        expect(pass.animated).toBe(false);
        pass.setGround(() => {}, { mask: new Uint8Array(4), w: 2, h: 2 }, { cut, settled: true });
        expect(pass.animated).toBe(true);
    });

    it('is animated exactly when there is water', () => {
        const { pass } = setup();

        pass.setScene(sceneOf(), new Map());
        expect(pass.animated).toBe(false);
        pass.setScene(sceneOf({ ponds: [[[1, 1], [9, 1], [9, 9]]] }), new Map());
        expect(pass.animated).toBe(true);
    });

    it('bakes into a canvas at the requested size and scale', () => {
        const { pass, made } = setup();

        pass.setScene(sceneOf(), new Map());
        pass.renderFull(4096, 2926, 0);

        expect(made.some((m) => m.ctx.canvas.width === 4096 && m.ctx.canvas.height === 2926)).toBe(true);

        const scale = paintTop.mock.calls[0][3] as number;

        expect(scale).toBeCloseTo(4096 / 1400, 5);
    });

    it('survives a scene without a settlement model', () => {
        const { pass } = setup();

        const bare = { ...emptyLocationScene({ w: 4096, h: 2926 }, 7), settlement: undefined };

        pass.setScene(bare, new Map());
        expect(() => pass.draw(frame)).not.toThrow();
    });

    it('switches the top painter with the look and repaints both layers', () => {
        const { pass } = setup();

        const a = sceneOf();

        pass.setScene(a, new Map());
        pass.draw(frame);
        expect(paintTop).toHaveBeenCalledTimes(1);
        expect(paintTopPainted).not.toHaveBeenCalled();

        pass.setScene({ ...a, stampLook: 'painted' }, new Map());
        pass.draw(frame);
        expect(paintTopPainted).toHaveBeenCalledTimes(1);
        expect(paintTop).toHaveBeenCalledTimes(1);
        expect(paintBase).toHaveBeenCalledTimes(2);
        expect(paintBase.mock.calls[1][2]).toMatchObject({ look: 'painted' });
    });

    it('renders the chosen look in renderFull and keeps the parchment style schematic', () => {
        const { pass } = setup();

        const a = { ...sceneOf(), stampLook: 'painted' as const };

        pass.setScene(a, new Map());
        pass.renderFull(400, 285, 0);
        expect(paintTopPainted).toHaveBeenCalledTimes(1);

        pass.setScene({ ...a, style: 'ink' }, new Map());
        pass.renderFull(400, 285, 0);
        expect(paintTopPainted).toHaveBeenCalledTimes(1);
        expect(paintTop).toHaveBeenCalledTimes(1);
    });

    it('reuses the sharp window canvases and its base while only the top layer changes', () => {
        vi.useFakeTimers();

        const { pass, made } = setup();

        const zoomed = { w: 800, h: 570, view: { x: 0, y: 0, zoom: 1 }, time: 0 };

        const a = sceneOf();

        pass.setScene(a, new Map());
        pass.draw(zoomed);
        vi.advanceTimersByTime(300);
        expect(paintBase).toHaveBeenCalledTimes(2);

        const canvases = made.length;

        pass.setScene({ ...a, settlement: { ...a.settlement!, houses: [] } }, new Map());
        pass.draw(zoomed);
        vi.advanceTimersByTime(300);
        expect(paintBase).toHaveBeenCalledTimes(2);
        expect(paintTop).toHaveBeenCalledTimes(4);
        expect(made.length).toBe(canvases);
        vi.useRealTimers();
    });
});
