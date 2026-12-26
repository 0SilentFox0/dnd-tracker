import { DEFAULT_FOG_PALETTE, type FogPalette } from './cloud-texture';

import { openGlScreen } from '@/lib/utils/canvas/gl-screen';

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float time;
uniform vec3 uShadow;
uniform vec3 uLight;
uniform float uMoon;
out vec4 color;

float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.34);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), s.x),
               mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), s.x), s.y);
}

float clouds(vec2 p) {
    float result = 0.;
    float weight = .52;
    for (int i = 0; i < 5; i++) {
        result += weight * noise(p);
        p = mat2(1.78, 1.04, -1.04, 1.78) * p + vec2(5.3, 11.7);
        weight *= .49;
    }
    return result;
}

void main() {
    vec2 p = vUv * vec2(1.48, 1.);
    vec2 warp = vec2(
        clouds(p * 2.36 + vec2(time * .105, 3.1)),
        clouds(p * 2.65 + vec2(-4., -time * .09))
    );
    float banks = clouds(p * 4.1 + warp * .82 + vec2(-time * .29, time * .093));
    float wisps = clouds(p * 7.9 - warp * 1.05 + vec2(time * .17, -time * .21));
    float shade = smoothstep(.25, .75, banks * .78 + wisps * .22);
    float reflection = smoothstep(.49, .85, wisps) * smoothstep(.35, .7, banks);
    float moon = (1. - smoothstep(.12, 1., vUv.x * .73 + vUv.y * .56)) * uMoon;
    vec3 shadow = uShadow + moon * vec3(.09, .10, .15);
    vec3 light = uLight + moon * vec3(.08, .07, .08);
    color = vec4(mix(shadow, light, shade) + reflection * .1, 1.);
}`;

interface SharedContext {
    canvas: HTMLCanvasElement;
    render: (seconds: number, palette: FogPalette) => boolean;
    destroy: () => void;
    refs: number;
}

let shared: SharedContext | null = null;

function createShared(): SharedContext | null {
    const canvas = document.createElement('canvas');

    canvas.width = 256;
    canvas.height = 160;

    const open = () =>
        openGlScreen(canvas, {
            fs: FRAGMENT,
            uniforms: ['time', 'uShadow', 'uLight', 'uMoon'],
            context: { alpha: false, preserveDrawingBuffer: true },
        });

    let screen = open();

    if (!screen) return null;

    // asked for, or the browser never gives a lost context back
    const onLost = (e: Event) => e.preventDefault();

    const onRestored = () => {
        screen?.dispose();
        screen = open();
    };

    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    return {
        canvas,
        refs: 0,
        render(seconds, { shadow, light, moon }) {
            if (!screen || screen.gl.isContextLost()) return false;

            const { gl, u } = screen;

            gl.uniform1f(u.time, seconds);
            gl.uniform3f(
                u.uShadow,
                shadow[0] / 255,
                shadow[1] / 255,
                shadow[2] / 255
            );
            gl.uniform3f(
                u.uLight,
                light[0] / 255,
                light[1] / 255,
                light[2] / 255
            );
            gl.uniform1f(u.uMoon, moon);
            screen.draw();

            return true;
        },
        destroy() {
            canvas.removeEventListener('webglcontextlost', onLost);
            canvas.removeEventListener('webglcontextrestored', onRestored);
            screen?.dispose();
        },
    };
}

export interface CloudMotion {
    canvas: HTMLCanvasElement;
    render: (seconds: number, palette?: FogPalette) => boolean;
    release: () => void;
}

/** Refcounted: the one WebGL context lives until the last user releases it; consume `canvas` right after `render`. */
export function acquireCloudMotion(): CloudMotion | null {
    shared ??= createShared();

    const context = shared;

    if (!context) return null;

    context.refs += 1;

    let released = false;

    return {
        canvas: context.canvas,
        render: (seconds, palette = DEFAULT_FOG_PALETTE) =>
            !released && context.render(seconds, palette),
        release() {
            if (released) return;

            released = true;
            context.refs -= 1;

            if (context.refs > 0) return;

            context.destroy();

            if (shared === context) shared = null;
        },
    };
}
