import { createHeroFogRenderer, type HeroFogFrame } from './hero-fog-renderer';

import { subscribe } from '@/lib/utils/canvas/ticker';

const MAX_PIXELS = 1_800_000;

const PIXEL_SCALE = 0.75;

// After this long without a pointer the torch wanders on its own, dimmer.
const IDLE_MS = 2600;

const FADE_SECONDS = 1.8;

const STILL_TIME = 12;

const FPS = 60;

export interface HeroFogOptions {
    live: boolean;
    pointer: boolean;
}

/** Runs `tick` while the canvas is on screen in a visible tab; returns a cleanup. */
function tickWhileVisible(canvas: HTMLCanvasElement, tick: (now: number, dt: number) => void): () => void {
    let unsubscribe: (() => void) | null = null;

    let onScreen = true;

    const sync = () => {
        if (onScreen && !document.hidden) {
            unsubscribe ??= subscribe(tick, { fps: FPS });

            return;
        }

        unsubscribe?.();
        unsubscribe = null;
    };

    const observer =
        typeof IntersectionObserver === 'undefined'
            ? null
            : new IntersectionObserver((entries) => {
                  onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
                  sync();
              });

    observer?.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
        unsubscribe?.();
        observer?.disconnect();
        document.removeEventListener('visibilitychange', sync);
    };
}

/** Follows the box of the canvas on the page and keeps its pixels in budget. */
function trackBox(canvas: HTMLCanvasElement) {
    let rect = canvas.getBoundingClientRect();

    const measure = () => {
        rect = canvas.getBoundingClientRect();
    };

    const resize = () => {
        measure();

        const scale = Math.min(
            PIXEL_SCALE * Math.min(window.devicePixelRatio || 1, 2),
            Math.sqrt(MAX_PIXELS / Math.max(1, rect.width * rect.height))
        );

        canvas.width = Math.max(1, Math.round(rect.width * scale));
        canvas.height = Math.max(1, Math.round(rect.height * scale));
    };

    resize();

    return {
        /** The event in 0..1 of the canvas, y down. */
        locate: (e: PointerEvent) => ({ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height }),
        listen() {
            window.addEventListener('resize', resize, { passive: true });
            window.addEventListener('scroll', measure, { passive: true });

            return () => {
                window.removeEventListener('resize', resize);
                window.removeEventListener('scroll', measure);
            };
        },
    };
}

/** Starts the hero fog on `canvas`; returns a cleanup, or null when WebGL2 is unavailable. */
export function startHeroFog(canvas: HTMLCanvasElement, { live, pointer }: HeroFogOptions): (() => void) | null {
    const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: true,
        premultipliedAlpha: true,
    });

    if (!gl) return null;

    const render = createHeroFogRenderer(gl, canvas);

    if (!render) return null;

    const box = trackBox(canvas);

    const aim = { x: 0.62, y: 0.5 };

    const frame: HeroFogFrame = { seconds: 0, dt: 0, from: { ...aim }, torch: { ...aim }, gain: 1, fade: live ? 0 : 1 };

    let ready = false;

    const draw = (seconds: number, dt: number, idle: boolean) => {
        const { from, torch } = frame;

        const follow = 1 - Math.exp(-dt * (idle ? 1.8 : 11));

        from.x = torch.x;
        from.y = torch.y;
        torch.x += (aim.x - torch.x) * follow;
        torch.y += (aim.y - torch.y) * follow;
        frame.seconds = seconds;
        frame.dt = dt;
        frame.gain = idle ? 0.55 : 1;
        render(frame);

        if (ready) return;

        canvas.dataset.ready = '';
        ready = true;
    };

    if (!live) {
        draw(STILL_TIME, 0, true);

        return () => {};
    }

    const start = performance.now();

    let lastPointer = -Infinity;

    const tick = (now: number, dt: number) => {
        const seconds = (now - start) / 1000;

        const idle = now - lastPointer > IDLE_MS;

        if (idle) {
            aim.x = 0.62 + 0.22 * Math.sin(seconds * 0.21);
            aim.y = 0.5 + 0.2 * Math.sin(seconds * 0.33 + 1.2);
        }

        frame.fade = Math.min(1, frame.fade + dt / FADE_SECONDS);
        draw(seconds, Math.min(dt, 0.1), idle);
    };

    const onMove = (e: PointerEvent) => {
        const { x, y } = box.locate(e);

        if (x < 0 || y < 0 || x > 1 || y > 1) return;

        aim.x = x;
        aim.y = 1 - y;
        lastPointer = performance.now();
    };

    const stopBox = box.listen();

    if (pointer) window.addEventListener('pointermove', onMove, { passive: true });

    const stopTicks = tickWhileVisible(canvas, tick);

    return () => {
        stopTicks();
        stopBox();
        window.removeEventListener('pointermove', onMove);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
}
