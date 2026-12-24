import {
    ACESFilmicToneMapping,
    PCFShadowMap,
    PerspectiveCamera,
    Scene,
    SRGBColorSpace,
    WebGLRenderer,
} from 'three';

import { createDieFactory } from './die-factory';
import { createShowcaseDice } from './showcase-dice';
import { cellFor, FOV } from './showcase-slots';
import { buildStage } from './showcase-stage';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import type { DiceStyle } from '@/types/dice-style';

export interface Showcase {
    setStyle(style: DiceStyle): void;
    roll(): void;
    setActive(active: boolean): void;
    preload(urls: string[]): void;
    dispose(): void;
}

function createRenderer() {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';

    return renderer;
}

const isWide = (aspect: number) => aspect >= 1.9;

function fitCamera(camera: PerspectiveCamera, aspect: number) {
    camera.aspect = aspect;

    const halfW = isWide(aspect) ? 8.6 : 6.6;

    const dist = Math.max(
        halfW / (Math.tan((FOV * Math.PI) / 360) * aspect),
        3.5 / Math.tan((FOV * Math.PI) / 360)
    );

    camera.position.set(0, 2.6 + dist * 0.09, dist);
    camera.lookAt(0, 2.6, 0);
    camera.updateProjectionMatrix();
}

export function createShowcase(
    host: HTMLElement,
    opts: { style?: DiceStyle; reducedMotion?: boolean } = {}
): Showcase {
    const reduced = !!opts.reducedMotion;

    const renderer = createRenderer();

    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(FOV, 2.9, 0.1, 100);

    const stage = buildStage(scene, renderer);

    const factory = createDieFactory(scene, stage.envMap, 8, cellFor, 0, () => {
        if (!disposed) frame(performance.now());
    });

    const dice = createShowcaseDice(factory, reduced);

    let last = 0;

    let raf = 0;

    let active = true;

    let disposed = false;

    function layout() {
        const width = host.clientWidth || 1;

        const height = host.clientHeight || 1;

        const aspect = width / Math.max(1, height);

        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(1, width))
        );
        renderer.setSize(width, height, false);
        fitCamera(camera, aspect);
        dice.showOuter(isWide(aspect));
        dice.place(last);
    }

    function frame(now: number) {
        last = now;
        dice.place(now);
        stage.animate(reduced ? null : now / 1000);
        renderer.render(scene, camera);
    }

    function loop(now: number) {
        raf = 0;

        if (disposed || !active) return;

        frame(now);

        if (!reduced || dice.rolling()) raf = requestAnimationFrame(loop);
    }

    function wake() {
        if (!raf && active && !disposed) raf = requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(() => {
        layout();
        wake();
        frame(performance.now());
    });

    dice.build(opts.style ?? CLASSIC_DICE_STYLE);
    layout();
    observer.observe(host);
    wake();

    return {
        setStyle(next) {
            dice.build(next);
            layout();
            frame(performance.now());
        },
        roll() {
            const now = performance.now();

            dice.roll(now);

            if (reduced) frame(now);
            else wake();
        },
        setActive(on) {
            active = on;

            if (on) wake();
            else {
                cancelAnimationFrame(raf);
                raf = 0;
            }
        },
        preload: (urls) => factory.preload(urls),
        dispose() {
            disposed = true;
            cancelAnimationFrame(raf);
            observer.disconnect();
            dice.dispose();
            factory.dispose();
            stage.dispose();
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
