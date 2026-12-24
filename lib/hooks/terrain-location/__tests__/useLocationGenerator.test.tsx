// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLocationGenerator } from '../useLocationGenerator';

import { DEFAULT_LOCATION_PARAMS, generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';

const req = { seed: 5, size: { w: 256, h: 180 }, style: 'color' as const };

async function setup() {
    const { result } = renderHook(() => useLocationGenerator());

    await result.current.load();

    return result.current.generate;
}

describe('useLocationGenerator', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('lets the page show that it works before it starts, and starts nothing once it is stopped', async () => {
        const frames: FrameRequestCallback[] = [];

        const generate = await setup();

        vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));

        const stop = new AbortController();

        const job = generate(req, stop.signal);

        expect(frames).toHaveLength(1);

        stop.abort();
        frames[0](0);

        await expect(job).rejects.toThrow(/abort/i);
    });

    it('makes the settlement of the seed, also on a hidden page that draws no frames', async () => {
        const generate = await setup();

        vi.stubGlobal('requestAnimationFrame', () => 0);

        const { scene } = await generate(req);

        const same = generateLocationScene(req, DEFAULT_LOCATION_PARAMS, () => ({ name: '', subtitle: '' })).scene;

        expect(scene.settlement?.houses).toEqual(same.settlement?.houses);
        expect(scene.settlement?.houses.length).toBeGreaterThan(0);
    });
});
