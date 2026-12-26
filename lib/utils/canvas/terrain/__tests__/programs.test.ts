// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTerrainRenderer } from '../renderer';

import { traceCanvases, tracingGl } from '@/lib/utils/canvas/__tests__/trace';
import { createProgram, warmPrograms } from '@/lib/utils/canvas/gl';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';
import { createTerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/maps/terrain';

const DONE = 0x91b1;

/** A context whose programs are ready only after `polls` questions; asking for the status of an unready one is what blocks a page. */
function setup({ parallel = true, polls = 3 } = {}) {
    const asked = new Map<unknown, number>();

    const blocked: unknown[] = [];

    let links = 0;

    let trips = 0;

    const plain = tracingGl(() => undefined) as unknown as Record<string, unknown>;

    const own: Record<string, unknown> = {
        getExtension: (name: string) => (parallel && name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: DONE } : null),
        // answered by the GPU process, after everything it was told to compile
        isProgram: () => {
            trips++;

            return true;
        },
        isContextLost: () => false,
        linkProgram: () => void links++,
        getProgramParameter: (program: unknown, what: unknown) => {
            const n = asked.get(program) ?? 0;

            if (what === DONE) {
                asked.set(program, n + 1);

                return n >= polls;
            }

            if (n < polls) blocked.push(program);

            return true;
        },
    };

    const gl = new Proxy(plain, { get: (target, key) => own[key as string] ?? target[key as string] });

    traceCanvases(() => gl as unknown as WebGL2RenderingContext);

    const renderer = createTerrainRenderer(document.createElement('canvas'), createTerrainWorker());

    if (!renderer) throw new Error('no renderer');

    blocked.length = 0;
    links = 0;
    trips = 0;

    return { gl: gl as unknown as WebGL2RenderingContext, renderer, blocked, links: () => links, trips: () => trips };
}

const size = { w: 300, h: 200 };

const world = (patch: Partial<TerrainScene> = {}) => ({ ...emptyWorldScene(size, 'color', 1), ...patch });

const cases: [string, TerrainScene][] = [
    ['a painted world', world()],
    ['a bright world', world({ atlasTone: 'bright' })],
    ['a schematic world', world({ stampLook: 'schematic' })],
    ['a parchment world', world({ style: 'ink' })],
    ['a location', emptyLocationScene(size, 1)],
];

describe('programs prepared before the scene', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it.each(cases)('%s waits for no program once it is warm', async (_name, scene) => {
        vi.stubGlobal('Worker', undefined);

        const { renderer, blocked, links, trips } = setup();

        await renderer.warm(scene);

        const prepared = links();

        expect(prepared).toBeGreaterThan(1);
        expect(trips()).toBe(0);

        renderer.setScene(scene, new Map());
        renderer.uploadMasks(worldMaskSet(size));
        renderer.draw({ x: 0, y: 0, zoom: 1 });

        expect(links()).toBe(prepared);
        expect(blocked).toHaveLength(0);

        await renderer.warm(scene);

        expect(links()).toBe(prepared);
        // a settlement would go on painting without the canvases of the test
        renderer.dispose();
    });

    it('no longer waits for a program that is in use', async () => {
        const { gl } = setup({ polls: Infinity });

        const warming = warmPrograms(gl, [['vs', 'fs']]);

        createProgram(gl, 'vs', 'fs');
        await warming;
    });

    it('does nothing where the browser cannot compile in the background', async () => {
        const { renderer, links } = setup({ parallel: false });

        await renderer.warm(world());

        expect(links()).toBe(0);

        renderer.setScene(world(), new Map());

        expect(links()).toBeGreaterThan(1);
    });
});
