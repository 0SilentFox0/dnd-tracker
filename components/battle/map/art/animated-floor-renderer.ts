import { FLOOR_FS } from './animated-floor-shader';

import { bindUnit, createTexture, uploadImage } from '@/lib/utils/canvas/gl';
import { openGlScreen } from '@/lib/utils/canvas/gl-screen';

export interface FloorLayer {
    mask: TexImageSource;
    texture: TexImageSource;
    emission?: TexImageSource;
    speed: number;
    pulse: number;
}

export interface AnimatedFloorRenderer {
    setLayers(layers: FloorLayer[]): void;
    frame(tSec: number, grid: [number, number]): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

interface UploadedLayer {
    mask: WebGLTexture;
    texture: WebGLTexture;
    emission: WebGLTexture | null;
    speed: number;
    pulse: number;
}

export function createAnimatedFloorRenderer(
    canvas: HTMLCanvasElement
): AnimatedFloorRenderer | null {
    const screen = openGlScreen(canvas, {
        fs: FLOOR_FS,
        uniforms: ['uGrid', 'uT', 'uSpeed', 'uPulse', 'uGlow'],
        samplers: ['uMask', 'uTex', 'uEmit'],
    });

    if (!screen) return null;

    const { gl, u } = screen;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let uploaded: UploadedLayer[] = [];

    const release = () => {
        for (const { mask, texture, emission } of uploaded) {
            gl.deleteTexture(mask);
            gl.deleteTexture(texture);
            gl.deleteTexture(emission);
        }

        uploaded = [];
    };

    const upload = (source: TexImageSource, repeat: boolean) => {
        const texture = createTexture(gl, { repeat });

        uploadImage(gl, texture, source);

        return texture;
    };

    return {
        setLayers(layers) {
            release();

            if (gl.isContextLost()) return;

            uploaded = layers.map(({ mask, texture, emission, speed, pulse }) => ({
                mask: upload(mask, false),
                texture: upload(texture, true),
                emission: emission ? upload(emission, true) : null,
                speed,
                pulse,
            }));
        },

        frame(tSec, grid) {
            screen.clear();
            gl.uniform2f(u.uGrid, grid[0], grid[1]);
            gl.uniform1f(u.uT, tSec);

            for (const { mask, texture, emission, speed, pulse } of uploaded) {
                bindUnit(gl, 0, mask);
                bindUnit(gl, 1, texture);
                bindUnit(gl, 2, emission ?? texture);
                gl.uniform1f(u.uSpeed, speed);
                gl.uniform1f(u.uPulse, pulse);
                gl.uniform1f(u.uGlow, emission ? 1 : 0);
                screen.draw();
            }
        },

        resize: screen.resize,

        dispose() {
            release();
            screen.dispose();
        },
    };
}
