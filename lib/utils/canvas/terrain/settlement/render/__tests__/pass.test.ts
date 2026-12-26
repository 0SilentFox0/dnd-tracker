import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const paintBase = vi.fn();

const paintTop = vi.fn();

const paintTopPainted = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/settlement/paint-base', () => ({ paintBase: (...a: unknown[]) => paintBase(...a) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/paint-top', () => ({ paintTop: (...a: unknown[]) => paintTop(...a) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/painted/paint-top', () => ({ paintTopPainted: (...a: unknown[]) => paintTopPainted(...a) }));

import { getMaterial } from '@/lib/constants/terrain';
import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { createSettlementPass } from '@/lib/utils/canvas/terrain/settlement/render/pass';
import * as textures from '@/lib/utils/canvas/terrain/settlement/textures';
import * as waterTex from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { Pt, Settlement, SRoad, STree, TerrainScene } from '@/types/maps/terrain';

function mockGl() {
    const calls: { name: string; args: unknown[] }[] = [];

    /** Calls that throw from now on. */
    const broken = new Set<string>();

    const gl = new Proxy({} as Record<string, unknown>, {
        get(target, prop: string) {
            if (prop in target) return target[prop];

            if (/^[A-Z_0-9]+$/.test(prop)) return 1;

            return (...args: unknown[]) => {
                if (broken.has(prop)) throw new Error(`${prop} failed`);

                calls.push({ name: prop, args });

                return prop === 'getShaderParameter' || prop === 'getProgramParameter' ? true : {};
            };
        },
    }) as unknown as WebGL2RenderingContext;

    return { gl, calls, broken };
}

type Run = TerrainWorker['run'];

/** Every paint takes `clock.cost` ms; a draw paints for a slice of 24. */
const clock = { now: 0, cost: 0 };

function setup(run: Run = () => null) {
    const { gl, calls, broken } = mockGl();

    const f = mockFactory();

    const pass = createSettlementPass(gl, {} as WebGLVertexArrayObject, { run }, f.createCanvas)!;

    const count = (name: string) => calls.filter((c) => c.name === name).length;

    return { pass, count, broken, made: f.made };
}

const frame = { w: 800, h: 570, view: { x: 0, y: 0, zoom: 0.3 }, time: 0 };

const CLOSE = { ...frame, view: { x: 0, y: 0, zoom: 1 } };

/** 1400 x 1000 su at two px per su, in tiles of 512. */
const TILES = 24;

const sceneOf = (patch: Partial<TerrainScene['settlement'] & object> = {}, style: TerrainScene['style'] = 'color'): TerrainScene => {
    const base = { ...emptyLocationScene({ w: 4096, h: 2926 }, 7), stampLook: 'schematic' as const };

    return { ...base, style, settlement: { ...base.settlement!, ...patch } };
};

const TREE: STree = { id: 1, x: 100, y: 100, r: 8, sp: 'oak', j: 0.5 };

const ROAD: SRoad = { id: 2, kind: 'dirt', w: 10, pts: [[60, 60], [90, 90]] };

const painted = () => ({ base: paintBase.mock.calls.length, top: paintTop.mock.calls.length });

const POND: Pt[][] = [[[1, 1], [9, 1], [9, 9]]];

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    Object.assign(clock, { now: 0, cost: 0 });
    vi.spyOn(performance, 'now').mockImplementation(() => clock.now);

    for (const paint of [paintBase, paintTop, paintTopPainted]) paint.mockReset();

    for (const paint of [paintTop, paintTopPainted]) paint.mockImplementation(() => (clock.now += clock.cost));
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('SettlementPass', () => {
    function opened(scene = sceneOf(), run?: Run) {
        const map = setup(run);

        map.pass.setScene(scene, new Map());
        map.pass.draw(frame);

        return { ...map, scene, edit: (patch: Partial<Settlement>) => map.pass.setScene({ ...scene, settlement: { ...scene.settlement!, ...patch } }, new Map()) };
    }

    it('paints the ground anew only under what lies on it', () => {
        const { pass, edit } = opened();

        expect(painted()).toEqual({ base: TILES, top: TILES });
        edit({ trees: [TREE] });
        pass.draw(frame);
        expect(painted()).toEqual({ base: TILES, top: TILES + 1 });
        edit({ trees: [TREE], roads: [ROAD] });
        pass.draw(frame);
        expect(painted()).toEqual({ base: TILES + 1, top: TILES + 2 });
    });

    it('paints everything anew in another style, look or order of the items', () => {
        const { pass, scene, edit } = opened(sceneOf({ trees: [TREE, { ...TREE, id: 3 }] }));

        edit({ trees: scene.settlement!.trees.toReversed() });
        pass.draw(frame);
        expect(painted()).toEqual({ base: 2 * TILES, top: 2 * TILES });
        pass.setScene({ ...scene, style: 'ink' }, new Map());
        pass.draw(frame);
        expect(painted()).toEqual({ base: 3 * TILES, top: 3 * TILES });
        pass.setScene({ ...scene, stampLook: 'painted' }, new Map());
        pass.draw(frame);
        expect(painted()).toEqual({ base: 4 * TILES, top: 3 * TILES });
        expect(paintTopPainted).toHaveBeenCalledTimes(TILES);
        expect(paintBase.mock.lastCall![2]).toMatchObject({ look: 'painted' });
    });

    it('the picture of a material leaves what does not use it alone', () => {
        const { pass, scene } = opened();

        pass.setScene(scene, new Map([[getMaterial('cobble').look.color.texture, {} as TexImageSource]]));
        pass.draw(frame);
        expect(painted()).toEqual({ base: TILES, top: TILES });
        pass.setScene(scene, new Map([['roof-slate', { width: 8, height: 8 } as TexImageSource]]));
        pass.draw(frame);
        expect(painted()).toEqual({ base: 2 * TILES, top: 2 * TILES });
    });

    it('building the textures counts as painting: the page has its turn before the first tile', async () => {
        const { pass, scene } = opened();

        vi.spyOn(textures, 'buildSettlementTextures').mockImplementationOnce((...args) => {
            clock.now += 30;

            return textures.buildSettlementTextures(...args);
        });
        pass.setScene({ ...scene, style: 'ink' }, new Map());
        pass.draw(frame);
        expect(painted()).toEqual({ base: TILES, top: TILES });
        await vi.advanceTimersByTimeAsync(0);
        expect(painted()).toEqual({ base: 2 * TILES, top: 2 * TILES });
    });

    it('paints the first picture in slices and gives the page back between them', async () => {
        clock.cost = 10;

        const { pass, count } = opened();

        const done = vi.fn();

        void pass.painted().then(done);

        expect(painted().top).toBe(2);
        expect(count('drawArrays')).toBe(0);
        await vi.advanceTimersByTimeAsync(0);
        expect(painted().top).toBe(4);
        await vi.advanceTimersByTimeAsync(100);
        expect(painted().top).toBe(TILES);
        expect(count('drawArrays')).toBeGreaterThan(0);
        expect(done).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(100);
        expect(painted().top).toBe(TILES);
    });

    it('a tile that would not fit into the slice waits for the next one, one is always painted', async () => {
        clock.cost = 23;

        opened();

        expect(clock.now).toBe(23);
        clock.cost = 90;
        await vi.advanceTimersByTimeAsync(0);
        expect(clock.now).toBe(23 + 90);
        clock.cost = 3;
        await vi.advanceTimersByTimeAsync(1);
        expect(clock.now).toBe(23 + 90 + 21);
    });

    it('keeps the last whole picture while another one is painted', async () => {
        const { pass, count, scene } = opened();

        clock.cost = 10;

        const drawn = count('drawArrays');

        pass.setScene({ ...scene, style: 'ink' }, new Map());
        pass.draw(frame);
        expect(count('deleteTexture')).toBe(0);
        expect(count('drawArrays')).toBeGreaterThan(drawn);
        await vi.advanceTimersByTimeAsync(100);
        expect(count('deleteTexture')).toBe(1);
    });

    it('nobody waits for a picture that cannot be painted', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        clock.cost = 10;

        const { pass } = opened();

        paintTop.mockImplementation(() => {
            throw new Error('no canvas memory');
        });

        const waiting = pass.painted();

        await vi.advanceTimersByTimeAsync(10);
        await waiting;
        expect(logged).toHaveBeenCalledTimes(1);
    });

    it('nobody waits either when the very first draw fails, and its caller hears of it', async () => {
        const { pass } = setup();

        paintTop.mockImplementation(() => {
            throw new Error('no canvas memory');
        });
        pass.setScene(sceneOf(), new Map());

        const waiting = pass.painted();

        expect(() => pass.draw(frame)).toThrow('no canvas memory');
        await waiting;
    });

    it('a disposed map paints no more and leaves nobody waiting', async () => {
        clock.cost = 10;

        const { pass } = opened();

        const waiting = pass.painted();

        pass.dispose();
        await waiting;

        const { top } = painted();

        await vi.advanceTimersByTimeAsync(500);
        expect(painted().top).toBe(top);
    });

    it('hands the painted ground to the ground painter, for the part it paints', () => {
        const { pass } = opened();

        const ground = { paint: vi.fn(), cut: vi.fn() };

        pass.setGround(ground);
        pass.touchGround([10, 10, 20, 20]);
        pass.draw(frame);
        expect(painted().base).toBe(TILES + 1);

        const { ground: paint, cut } = paintBase.mock.lastCall![2];

        paint('canvas');
        cut('canvas');
        expect(ground.paint).toHaveBeenCalledWith('canvas', [0, 0, 256, 256]);
        expect(ground.cut).toHaveBeenCalledWith('canvas', [0, 0, 256, 256]);
        pass.touchGround(null);
        pass.draw(frame);
        expect(painted().base).toBe(2 * TILES + 1);
    });

    it('is animated exactly when there is water', () => {
        const { pass } = setup();

        pass.setScene(sceneOf(), new Map());
        expect(pass.animated).toBe(false);
        pass.setPaintedWater({ mask: new Uint8Array(4), w: 2, h: 2 });
        expect(pass.animated).toBe(true);
        pass.setPaintedWater(null);
        pass.setScene(sceneOf({ ponds: POND }), new Map());
        expect(pass.animated).toBe(true);
    });

    it('waits for the water of the worker, asks once at a time and draws what it has meanwhile', async () => {
        const answers: ((field: unknown) => void)[] = [];

        const run = vi.fn((build: () => unknown) => {
            build();

            return new Promise((resolve) => answers.push(resolve));
        });

        const { pass, edit, count } = opened(sceneOf({ ponds: POND }), run as unknown as Run);

        const done = vi.fn();

        void pass.painted().then(done);
        void pass.ready().then(done);
        await vi.advanceTimersByTimeAsync(50);
        expect(done).not.toHaveBeenCalled();
        edit({ ponds: [...POND, ...POND] });
        pass.draw(frame);
        expect(run).toHaveBeenCalledTimes(1);

        const drawn = count('drawArrays');

        const field = { w: 1, h: 1, m: new Uint8ClampedArray(4), flow: new Uint8ClampedArray(4) };

        answers[0](field);
        await vi.advanceTimersByTimeAsync(0);
        expect(count('drawArrays')).toBeGreaterThan(drawn);
        expect(run).toHaveBeenCalledTimes(2);
        expect(done).not.toHaveBeenCalled();
        answers[1](field);
        await vi.advanceTimersByTimeAsync(0);
        expect(done).toHaveBeenCalledTimes(2);
    });

    describe('a bake that waits for the water', () => {
        const FIELD = { w: 1, h: 1, m: new Uint8ClampedArray(4), flow: new Uint8ClampedArray(4) };

        /** A worker that answers when the test says so. */
        function late() {
            const jobs: { answer(field?: unknown): Promise<void>; fail(): Promise<void> }[] = [];

            const run = ((build: () => unknown) => {
                build();

                return new Promise((resolve, reject) => {
                    const after = (settle: () => void) => async () => {
                        settle();
                        await vi.advanceTimersByTimeAsync(10);
                    };

                    jobs.push({ answer: (field = FIELD) => after(() => resolve(field))(), fail: after(() => reject(new Error('gone'))) });
                });
            }) as unknown as Run;

            return { jobs, run };
        }

        const waits = (promise: Promise<void>) => {
            const done = vi.fn();

            void promise.then(done);

            return async () => {
                await vi.advanceTimersByTimeAsync(0);

                return done.mock.calls.length === 0;
            };
        };

        it('goes on when the only pond was taken back meanwhile', async () => {
            const { jobs, run } = late();

            const { pass, edit } = opened(sceneOf(), run);

            edit({ ponds: POND });
            pass.draw(frame);
            edit({ ponds: [] });
            pass.draw(frame);

            const [ready, whole] = [waits(pass.ready()), waits(pass.painted())];

            expect(await ready()).toBe(true);
            await jobs[0].answer();
            expect(await ready()).toBe(false);
            expect(await whole()).toBe(false);
            expect(jobs).toHaveLength(1);
        });

        it('goes on when the map is not on the screen', async () => {
            const { jobs, run } = late();

            const { pass } = setup(run);

            pass.setScene(sceneOf({ ponds: POND }), new Map());

            const ready = waits(pass.ready());

            pass.setScene(sceneOf({ ponds: [...POND, ...POND] }), new Map());
            await jobs[0].answer();
            expect(await ready()).toBe(true);
            await jobs[1].answer();
            expect(await ready()).toBe(false);
        });

        it('goes on when somebody else took the picture without waiting', async () => {
            const { run } = late();

            const { pass } = opened(sceneOf({ ponds: POND }), run);

            const [ready, whole] = [waits(pass.ready()), waits(pass.painted())];

            pass.renderFull({ w: 400, h: 285, time: 0 }, true);
            await vi.advanceTimersByTimeAsync(10);
            expect(await ready()).toBe(false);
            expect(await whole()).toBe(false);
        });

        it.each(['answer', 'fail'] as const)('goes on when the water cannot be shown after the worker did %s', async (how) => {
            const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

            const { jobs, run } = late();

            const { pass, broken } = opened(sceneOf({ ponds: POND }), run);

            const [ready, whole] = [waits(pass.ready()), waits(pass.painted())];

            broken.add('texImage2D');
            await jobs[0][how]();
            expect(await ready()).toBe(false);
            expect(await whole()).toBe(false);
            expect(logged).toHaveBeenCalled();
        });

        it('goes on when the editor was closed, before or while it waits', async () => {
            const { jobs, run } = late();

            const { pass } = opened(sceneOf({ ponds: POND }), run);

            const before = waits(pass.ready());

            const water = vi.spyOn(waterTex, 'waterField');

            pass.dispose();
            expect(await before()).toBe(false);
            expect(await waits(pass.ready())()).toBe(false);
            expect(await waits(pass.painted())()).toBe(false);
            await jobs[0].fail();
            expect(jobs).toHaveLength(1);
            expect(water).not.toHaveBeenCalled();
        });
    });

    it('computes the water itself when the worker fails, or when a bake cannot wait', async () => {
        const { pass, count } = opened(sceneOf({ ponds: POND }), (() => Promise.reject(new Error('gone'))) as Run);

        await pass.ready();

        const uploads = () => count('texImage2D');

        const before = uploads();

        const other = opened(sceneOf({ ponds: POND }), (() => new Promise(() => undefined)) as Run);

        expect(before).toBe(3);
        expect(other.count('texImage2D')).toBe(1);
        other.pass.renderFull({ w: 400, h: 285, time: 0 }, true);
        expect(other.count('texImage2D')).toBe(4);
    });

    it('bakes in one go into a canvas at the requested size and scale', () => {
        const { pass, made } = setup();

        pass.setScene(sceneOf(), new Map());
        pass.renderFull({ w: 4096, h: 2926, time: 0 }, true);

        expect(made.some((m) => m.ctx.canvas.width === 4096 && m.ctx.canvas.height === 2926)).toBe(true);
        expect(paintTop).toHaveBeenCalledTimes(1);
        expect(paintTop.mock.calls[0][0].area).toBeUndefined();
        expect(paintTop.mock.calls[0][3] as number).toBeCloseTo(4096 / 1400, 5);
    });

    it('survives a scene without a settlement model', () => {
        const { pass } = setup();

        const bare = { ...emptyLocationScene({ w: 4096, h: 2926 }, 7), settlement: undefined };

        pass.setScene(bare, new Map());
        expect(() => pass.draw(frame)).not.toThrow();
    });

    it('renders the chosen look in renderFull and keeps the parchment style schematic', () => {
        const { pass } = setup();

        const a = { ...sceneOf(), stampLook: 'painted' as const };

        pass.setScene(a, new Map());
        pass.renderFull({ w: 400, h: 285, time: 0 }, true);
        expect(paintTopPainted).toHaveBeenCalledTimes(1);

        pass.setScene({ ...a, style: 'ink' }, new Map());
        pass.renderFull({ w: 400, h: 285, time: 0 }, true);
        expect(paintTopPainted).toHaveBeenCalledTimes(1);
        expect(paintTop).toHaveBeenCalledTimes(1);
    });

    it('paints a close view once it has rested, then only what changed in it, and drops it with the view', () => {
        const { pass, edit, made } = opened();

        pass.draw(CLOSE);
        vi.advanceTimersByTime(100);
        pass.draw({ ...CLOSE, view: { ...CLOSE.view, x: 1 } });
        vi.advanceTimersByTime(100);
        expect(painted().base).toBe(TILES);
        pass.draw(CLOSE);
        vi.advanceTimersByTime(300);

        // 800 x 570 px
        const close = 4;

        expect(painted()).toEqual({ base: TILES + close, top: TILES + close });

        const canvases = made.length;

        edit({ trees: [TREE] });
        pass.draw(CLOSE);
        expect(painted()).toEqual({ base: TILES + close, top: TILES + close + 2 });
        pass.draw(frame);
        pass.draw(CLOSE);
        vi.advanceTimersByTime(300);
        expect(painted().base).toBe(TILES + 2 * close);
        expect(made.length).toBe(canvases);
    });

    it('paints what is seen first', () => {
        const { pass, edit } = opened();

        pass.draw(CLOSE);
        vi.advanceTimersByTime(300);
        paintTop.mockClear();
        clock.cost = 30;
        edit({ trees: [TREE] });
        pass.draw(CLOSE);
        expect(paintTop).toHaveBeenCalledTimes(1);
        expect(paintTop.mock.calls[0][3] as number).toBeCloseTo(4096 / 1400, 5);
        vi.advanceTimersByTime(50);
        expect(paintTop).toHaveBeenCalledTimes(2);
        expect(paintTop.mock.calls[1][3]).toBe(2);
    });
});
