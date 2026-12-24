import type { MaskSet } from './mask-texture';
import { HAZARD_FS } from './shader';

import { createTexture, uploadImage } from '@/lib/utils/canvas/gl';
import { openGlScreen } from '@/lib/utils/canvas/gl-screen';

export interface HazardRenderer {
    setMasks(m: MaskSet, genericColors: [number, number, number][]): void;
    frame(tSec: number, opts: { dm: boolean; grid: [number, number] }): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

const GENERIC_SLOTS = 4;

export function createHazardRenderer(
    canvas: HTMLCanvasElement
): HazardRenderer | null {
    const screen = openGlScreen(canvas, {
        fs: HAZARD_FS,
        uniforms: ['uGeneric', 'uGrid', 'uT', 'uDm'],
        samplers: ['uA', 'uB', 'uC'],
    });

    if (!screen) return null;

    const { gl, u } = screen;

    const textures = [0, 1, 2].map(() => createTexture(gl));

    return {
        setMasks(masks, genericColors) {
            masks.forEach((m, i) => {
                gl.activeTexture(gl.TEXTURE0 + i);
                uploadImage(gl, textures[i], m as TexImageSource);
            });

            const flat = new Float32Array(GENERIC_SLOTS * 3);

            for (let i = 0; i < GENERIC_SLOTS; i++)
                flat.set(
                    genericColors[Math.min(i, genericColors.length - 1)] ?? [
                        1, 0.5, 0.1,
                    ],
                    i * 3
                );

            gl.uniform3fv(u.uGeneric, flat);
        },

        frame(tSec, { dm, grid }) {
            screen.clear();
            gl.uniform2f(u.uGrid, grid[0], grid[1]);
            gl.uniform1f(u.uT, tSec);
            gl.uniform1f(u.uDm, dm ? 1 : 0);
            screen.draw();
        },

        resize: screen.resize,

        dispose() {
            for (const t of textures) gl.deleteTexture(t);

            screen.dispose();
        },
    };
}
