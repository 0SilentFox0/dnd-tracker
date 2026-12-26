import { beforeEach, describe, expect, it, vi } from 'vitest';

import { packHeight, reliefRes, unpackHeight } from '../relief-pass';

import { atlasDefines } from '@/lib/constants/terrain/atlas-glsl';
import { HEIGHT_FS, SHADE_FS } from '@/lib/utils/canvas/terrain/world/glsl/relief-glsl';
import type { TerrainScene } from '@/types/maps/terrain';

const run = vi.fn();

vi.mock('@/lib/utils/canvas/gl', () => ({
    createProgram: () => ({ program: {}, uniform: () => null }),
    createTexture: () => ({}),
    bindUnit: () => undefined,
    uploadImage: () => undefined,
}));

vi.mock('../blur-pass', () => ({
    createBlurPass: () => ({ run: () => ({ fields: {}, biomeA: {}, relief0: {} }), dispose: () => undefined }),
}));

vi.mock('../ground-array', () => ({
    createGroundArray: () => ({ set: () => undefined, bind: () => undefined, dispose: () => undefined }),
}));

vi.mock('../relief-pass', async (orig) => ({
    ...(await orig<typeof import('../relief-pass')>()),
    createReliefPass: () => ({ run, height: {}, shade: {}, readHeight: () => undefined, dispose: () => undefined }),
}));

describe('reliefRes', () => {
    it('halves the long edge up to 2048 and keeps aspect', () => {
        expect(reliefRes({ w: 4096, h: 2731 })).toEqual({ w: 2048, h: 1366 });
        expect(reliefRes({ w: 192, h: 128 })).toEqual({ w: 96, h: 64 });
    });

    it('never goes below 8 px per axis', () => {
        const r = reliefRes({ w: 1, h: 64 });

        expect(r.w).toBeGreaterThanOrEqual(8);
        expect(r.h).toBeGreaterThanOrEqual(8);
    });
});

describe('height packing', () => {
    it('round-trips within 1/65535 and clamps', () => {
        for (const x of [0, 0.37, 1.4, 2]) expect(Math.abs(unpackHeight(...packHeight(x)) - x)).toBeLessThanOrEqual(1 / 65535);

        expect(unpackHeight(...packHeight(3))).toBeCloseTo(2, 4);
    });
});

describe('shader sources', () => {
    it('marches 16 shadow steps and uses the spine define', () => {
        expect(SHADE_FS).not.toContain('floor(dir*dist');
        expect(SHADE_FS).toContain('SHADOW_PENUMBRA_K');
        expect(SHADE_FS).toContain('SHADOW_BIAS');
        expect(atlasDefines()).toMatch(/#define SHADOW_PENUMBRA_K 3\.0/);
        expect(atlasDefines()).toContain('#define SHADOW_BLUR_RADIUS 1.5');
        expect(HEIGHT_FS).toContain('RELIEF_SPINE_POW');
    });
});

describe('world pass relief scheduling', () => {
    beforeEach(() => run.mockClear());

    it('skips the relief during strokes and runs once on settle', async () => {
        const { createWorldPass } = await import('../pass');

        const gl = new Proxy({}, { get: () => () => ({}) }) as unknown as WebGL2RenderingContext;

        const pass = createWorldPass(gl, {} as WebGLVertexArrayObject);

        const scene = { size: { w: 100, h: 100 }, seed: 1, style: 'color', mode: 'world', labels: [] } as unknown as TerrainScene;

        const args = { w: 10, h: 10, view: { x: 0, y: 0, zoom: 1 }, scene, maskTex: [{} as WebGLTexture], maskSize: { w: 8, h: 8 }, time: 0, anim: false };

        pass?.markMasksDirty();
        pass?.drawBase(args);
        expect(run).toHaveBeenCalledTimes(1);

        for (let i = 0; i < 5; i++) {
            pass?.markMasksDirty();
            pass?.drawBase(args);
        }

        expect(run).toHaveBeenCalledTimes(1);

        pass?.settleRelief();
        expect(run).toHaveBeenCalledTimes(2);

        pass?.settleRelief();
        expect(run).toHaveBeenCalledTimes(2);
    });

    it('runs on the first draw after load without any settle call', async () => {
        const { createWorldPass } = await import('../pass');

        const gl = new Proxy({}, { get: () => () => ({}) }) as unknown as WebGL2RenderingContext;

        const pass = createWorldPass(gl, {} as WebGLVertexArrayObject);

        const scene = { size: { w: 100, h: 100 }, seed: 1, style: 'color', mode: 'world', labels: [] } as unknown as TerrainScene;

        const args = { w: 10, h: 10, view: { x: 0, y: 0, zoom: 1 }, scene, maskTex: [{} as WebGLTexture], maskSize: { w: 8, h: 8 }, time: 0, anim: false };

        pass?.markMasksDirty();
        pass?.drawBase(args);
        expect(run).toHaveBeenCalledTimes(1);
    });

    it('runs for bake and preview order: upload, settle, then the draw', async () => {
        const { createWorldPass } = await import('../pass');

        const gl = new Proxy({}, { get: () => () => ({}) }) as unknown as WebGL2RenderingContext;

        const pass = createWorldPass(gl, {} as WebGLVertexArrayObject);

        const scene = { size: { w: 100, h: 100 }, seed: 1, style: 'color', mode: 'world', labels: [] } as unknown as TerrainScene;

        const args = { w: 10, h: 10, view: { x: 0, y: 0, zoom: 1 }, scene, maskTex: [{} as WebGLTexture], maskSize: { w: 8, h: 8 }, time: 0, anim: false };

        pass?.markMasksDirty();
        pass?.settleRelief();
        pass?.drawBase(args);
        pass?.drawFx(args);
        expect(run).toHaveBeenCalledTimes(1);
    });
});
