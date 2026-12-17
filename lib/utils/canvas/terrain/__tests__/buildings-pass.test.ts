// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { createBuildingsPass, sortInstancesByY } from '@/lib/utils/canvas/terrain/buildings-pass';
import { BUILDING_STRIDE, buildingInstances } from '@/lib/utils/terrain/buildings/render-data';
import type { Building } from '@/types/terrain';

const b = (id: string, y: number): Building => ({
    id,
    x: 0,
    y,
    w: 10,
    h: 10,
    r: 0,
    shape: 'rect',
    roof: 'roof-slate',
});

function mockGl() {
    const calls: { name: string; args: unknown[] }[] = [];

    const gl = new Proxy({} as Record<string, unknown>, {
        get(target, prop: string) {
            if (prop in target) return target[prop];

            if (/^[A-Z_0-9]+$/.test(prop)) return 1;

            return (...args: unknown[]) => {
                calls.push({ name: prop, args });

                if (prop === 'getShaderParameter' || prop === 'getProgramParameter') return true;

                return {};
            };
        },
    }) as unknown as WebGL2RenderingContext;

    return { gl, calls };
}

describe('sortInstancesByY', () => {
    it('orders whole instances by their y', () => {
        const data = buildingInstances([b('low', 90), b('high', 10), b('mid', 50)], 'color');

        const sorted = sortInstancesByY(data);

        expect([0, 1, 2].map((i) => sorted[i * BUILDING_STRIDE + 1])).toEqual([10, 50, 90]);
        expect(sorted[2 * BUILDING_STRIDE + 2]).toBe(10);
    });
});

describe('createBuildingsPass', () => {
    it('uploads sorted instances and draws one instanced call per count', () => {
        const { gl, calls } = mockGl();

        const pass = createBuildingsPass(gl);

        expect(pass).not.toBeNull();

        pass?.set(buildingInstances([b('a', 5), b('b', 1)], 'color'), new Map());

        const upload = calls.filter((c) => c.name === 'bufferData').at(-1);

        expect((upload?.args[1] as Float32Array).length).toBe(2 * BUILDING_STRIDE);

        const canvas = { getContext: vi.fn(() => null), width: 0, height: 0 };

        vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLCanvasElement);
        pass?.draw({ x: 0, y: 0, zoom: 1 }, 100, 100, 'ink');

        const draw = calls.find((c) => c.name === 'drawArraysInstanced');

        expect(draw?.args[3]).toBe(2);
    });

    it('draws nothing for an empty set', () => {
        const { gl, calls } = mockGl();

        const pass = createBuildingsPass(gl);

        pass?.set(new Float32Array(0), new Map());
        pass?.draw({ x: 0, y: 0, zoom: 1 }, 10, 10, 'color');

        expect(calls.some((c) => c.name === 'drawArraysInstanced')).toBe(false);
    });
});

describe('building shader', () => {
    it('ink roofs use only the texture luminance, never its colour', async () => {
        const { BUILDING_FS } = await import('../building-shaders');

        const ink = BUILDING_FS.slice(BUILDING_FS.indexOf('if(ink){'), BUILDING_FS.indexOf('}else{'));

        expect(ink).toContain('dot(tex,vec3(.299,.587,.114))');
        expect(ink.replace('dot(tex,vec3(.299,.587,.114))', '')).not.toMatch(/\btex\b/);
    });

    it('keeps line widths at least ~1.5 screen pixels at low zoom', async () => {
        const { BUILDING_FS } = await import('../building-shaders');

        expect(BUILDING_FS).toContain('float px=1./uZoom;');
        expect(BUILDING_FS).toContain('max(1.4,1.5*px)');
    });
});
