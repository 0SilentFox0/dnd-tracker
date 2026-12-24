import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTerrainRenderer } from '../renderer';

import { emptyScene } from '@/lib/utils/terrain/scene';
import { createTerrainWorker } from '@/lib/workers/terrain-client';

/** A context that accepts every call; its programs are valid until it is lost, also after it comes back. */
function fakeCanvas() {
    const state = { lost: false, programsValid: true };

    const special: Record<string, () => unknown> = {
        isContextLost: () => state.lost,
        isProgram: () => state.programsValid,
        getParameter: () => 4096,
        getShaderParameter: () => true,
        getProgramParameter: () => true,
    };

    const gl = new Proxy({} as Record<string, unknown>, {
        get: (_target, key: string) =>
            special[key] ?? (/^[A-Z0-9_]+$/.test(key) ? 1 : () => (key.startsWith('create') ? {} : undefined)),
    });

    const canvas = { width: 8, height: 8, getContext: () => gl } as unknown as HTMLCanvasElement;

    return { canvas, state };
}

describe('terrain renderer and its WebGL context', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'ImageData',
            class {
                constructor(
                    readonly data: Uint8ClampedArray,
                    readonly width: number,
                    readonly height: number
                ) {}
            }
        );
    });

    const setup = () => {
        const { canvas, state } = fakeCanvas();

        const renderer = createTerrainRenderer(canvas, createTerrainWorker());

        renderer?.setScene(emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass'), new Map());

        return { renderer, state };
    };

    it('reads pixels and reports a lost context', () => {
        const { renderer, state } = setup();

        expect(renderer?.lost).toBe(false);
        expect(renderer?.readPixels(4, 4).width).toBe(4);

        state.lost = true;

        expect(renderer?.lost).toBe(true);
    });

    it('refuses to return a blank picture once its programs are gone, even on a restored context', () => {
        const { renderer, state } = setup();

        state.programsValid = false;

        expect(() => renderer?.readPixels(4, 4)).toThrow('lost its context');
    });
});
