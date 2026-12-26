import { FLOOR_FS } from './animated-floor-shader';

import { bindUnit, createTexture, uploadImage } from '@/lib/utils/canvas/gl';
import { openGlScreen } from '@/lib/utils/canvas/gl-screen';
import type { FloorPaint } from '@/lib/utils/canvas/map-art/animated-cells';
import { markPainted } from '@/lib/utils/canvas/paint-mark';

export interface FloorLayer {
    mask: TexImageSource;
    texture: TexImageSource;
    emission?: TexImageSource;
    speed: number;
    pulse: number;
    paint?: FloorPaint;
}

export interface AnimatedFloorRenderer {
    setLayers(layers: FloorLayer[]): void;
    frame(tSec: number, grid: [number, number]): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

interface UploadedLayer extends Pick<FloorLayer, 'speed' | 'pulse' | 'paint'> {
    mask: WebGLTexture;
    texture: WebGLTexture;
    emission: WebGLTexture | null;
}

/** A floor tile of the map art: the texture as it is, two cells wide. */
const PLAIN: FloorPaint = { color: [0, 0, 0], wash: 0, repeat: 0.5, ripple: 0 };

export function createAnimatedFloorRenderer(
    canvas: HTMLCanvasElement
): AnimatedFloorRenderer | null {
    const screen = openGlScreen(canvas, {
        fs: FLOOR_FS,
        uniforms: ['uGrid', 'uT', 'uSpeed', 'uPulse', 'uGlow', 'uWash', 'uRepeat', 'uRipple'],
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

            uploaded = layers.map(({ mask, texture, emission, ...motion }) => ({
                mask: upload(mask, false),
                texture: upload(texture, true),
                emission: emission ? upload(emission, true) : null,
                ...motion,
            }));
        },

        frame(tSec, grid) {
            screen.clear();
            gl.uniform2f(u.uGrid, grid[0], grid[1]);
            gl.uniform1f(u.uT, tSec);

            for (const { mask, texture, emission, speed, pulse, paint = PLAIN } of uploaded) {
                bindUnit(gl, 0, mask);
                bindUnit(gl, 1, texture);
                bindUnit(gl, 2, emission ?? texture);
                gl.uniform1f(u.uSpeed, speed);
                gl.uniform1f(u.uPulse, pulse);
                gl.uniform1f(u.uGlow, emission ? 1 : 0);
                gl.uniform4f(u.uWash, ...paint.color, paint.wash);
                gl.uniform1f(u.uRepeat, paint.repeat);
                gl.uniform1f(u.uRipple, paint.ripple);
                screen.draw();
            }

            markPainted(canvas);
        },

        resize: screen.resize,

        dispose() {
            release();
            screen.dispose();
        },
    };
}
