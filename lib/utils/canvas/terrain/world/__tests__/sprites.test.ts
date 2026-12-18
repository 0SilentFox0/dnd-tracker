// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { makeWorldSprites } from '../sprites';

function harness() {
    const sizes: [number, number][] = [];

    const calls: string[] = [];

    const create = (w: number, h: number) => {
        sizes.push([w, h]);

        const ctx = new Proxy(
            {},
            {
                get: (_t, name: string) => {
                    if (name === 'createRadialGradient' || name === 'createLinearGradient') {
                        return () => ({ addColorStop: () => {} });
                    }

                    if (name === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });

                    return (...args: unknown[]) => {
                        if (name === 'arc' || name === 'lineTo') calls.push(`${name}:${args.join(',')}`);
                    };
                },
                set: () => true,
            },
        );

        return { width: w, height: h, getContext: () => ctx } as unknown as HTMLCanvasElement;
    };

    return { create, sizes, calls };
}

describe('makeWorldSprites', () => {
    it('color style yields 32 sprites including desert mountains', () => {
        const h = harness();

        const map = makeWorldSprites('color', 1, h.create);

        expect(map.size).toBe(32);
        expect(map.has('auto:mount-desert:7')).toBe(true);
        expect(map.get('auto:tree:0')).toMatchObject({ width: 26 * 4, height: 28 * 4 });
    });

    it('ink style yields 24 sprites without desert mountains', () => {
        const map = makeWorldSprites('ink', 1, harness().create);

        expect(map.size).toBe(24);
        expect([...map.keys()].some((k) => k.includes('desert'))).toBe(false);
    });

    it('is deterministic per seed and differs across seeds', () => {
        const a = harness();

        const b = harness();

        const c = harness();

        makeWorldSprites('color', 5, a.create);
        makeWorldSprites('color', 5, b.create);
        makeWorldSprites('color', 6, c.create);
        expect(a.calls).toEqual(b.calls);
        expect(a.calls).not.toEqual(c.calls);
    });
});
