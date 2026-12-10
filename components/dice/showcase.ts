import {
    ACESFilmicToneMapping,
    PCFShadowMap,
    PerspectiveCamera,
    Quaternion,
    Scene,
    SRGBColorSpace,
    Vector3,
    WebGLRenderer,
} from 'three';

import { createDieFactory } from './die-factory';
import type { DieHandle } from './engine';
import { faceBase } from './face-pose';
import {
    cellFor,
    FOV,
    ROLL_MS,
    type Slot,
    SLOTS,
    smooth,
} from './showcase-slots';
import { buildStage } from './showcase-stage';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import { clamp } from '@/lib/utils/common/clamp';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';
import type { DiceStyle } from '@/types/dice-style';

export interface Showcase {
    setStyle(style: DiceStyle): void;
    roll(): void;
    setActive(active: boolean): void;
    preload(urls: string[]): void;
    dispose(): void;
}

export function createShowcase(
    host: HTMLElement,
    opts: { style?: DiceStyle; reducedMotion?: boolean } = {}
): Showcase {
    const reduced = !!opts.reducedMotion;

    const slots = SLOTS.map((s) => ({ ...s }));

    let style = opts.style ?? CLASSIC_DICE_STYLE;

    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(FOV, 2.9, 0.1, 100);

    const stage = buildStage(scene, renderer);

    const {
        envMap,
        back,
        glowMaterial,
        ringMeshes,
        EMBERS,
        emberPos,
        emberVel,
        emberGeometry,
    } = stage;

    const factory = createDieFactory(scene, envMap, 8, cellFor, 0, () => {
        if (!disposed) frame(performance.now());
    });

    interface Live {
        slot: Slot;
        handle: DieHandle;
        base: Quaternion;
        from: Quaternion;
        axis: Vector3;
        turns: number;
        rollAt: number;
        rolling: boolean;
        hop: number;
    }

    let dice: Live[] = [];

    const toCam = new Vector3(0, 0.3, 1).normalize();

    function build() {
        dice.forEach((d) => d.handle.dispose());
        dice = slots.map((slot) => {
            const base = faceBase(slot.sides, slot.value, toCam);

            return {
                slot,
                handle: factory.createDie({
                    sides: slot.sides,
                    value: slot.value,
                    tens: slot.tens,
                    style,
                    scale: slot.scale,
                }),
                base,
                from: base.clone(),
                axis: new Vector3(1, 0, 0),
                turns: 0,
                rollAt: 0,
                rolling: false,
                hop: 0,
            };
        });
    }

    let aspect = 2.9;

    let spreadFactor = 1;

    let outerVisible = true;

    let last = 0;

    function layout(width: number, height: number) {
        aspect = width / Math.max(1, height);
        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(1, width))
        );
        renderer.setSize(width, height, false);
        camera.aspect = aspect;

        const wide = aspect >= 1.9;

        const halfW = wide ? 8.6 : 6.6;

        const dist = Math.max(
            halfW / (Math.tan((FOV * Math.PI) / 360) * aspect),
            3.5 / Math.tan((FOV * Math.PI) / 360)
        );

        camera.position.set(0, 2.6 + dist * 0.09, dist);
        camera.lookAt(0, 2.6, 0);
        camera.updateProjectionMatrix();
        spreadFactor = 1;
        outerVisible = wide;
        dice.forEach((d) => d.handle.setPose(pose(d, last)));
    }

    const tmp = new Quaternion();

    const wobble = new Quaternion();

    const euler = new Vector3();

    const spin = new Quaternion();

    const axisQ = new Quaternion();

    const out = new Quaternion();

    const AX = new Vector3(1, 0, 0);

    const AY = new Vector3(0, 1, 0);

    const AZ = new Vector3(0, 0, 1);

    function pose(d: Live, t: number) {
        const { slot } = d;

        const time = reduced ? 0 : t / 1000;

        let core = d.base;

        let hop = 0;

        if (d.rolling) {
            const k = clamp((t - d.rollAt) / ROLL_MS, 0, 1);

            const e = smooth(k);

            core = tmp.copy(d.from).slerp(d.base, e);
            core = spin
                .setFromAxisAngle(d.axis, Math.PI * 2 * d.turns * e)
                .multiply(core);
            hop = Math.sin(Math.PI * k) * 0.9;

            if (k >= 1) d.rolling = false;
        }

        euler.set(
            Math.sin(time * 0.55 + slot.phase) * 0.2,
            Math.sin(time * 0.4 + slot.phase * 1.7) * 0.32,
            Math.sin(time * 0.33 + slot.phase * 0.6) * 0.18
        );
        wobble.setFromAxisAngle(AX, euler.x);
        wobble.premultiply(axisQ.setFromAxisAngle(AY, euler.y));
        wobble.premultiply(axisQ.setFromAxisAngle(AZ, euler.z));

        const q = out.copy(wobble).multiply(core);

        const hidden = slot.outer && !outerVisible;

        return {
            x: slot.x * spreadFactor,
            y: slot.y + Math.sin(time * 0.9 + slot.phase) * 0.14 + hop,
            z: slot.z,
            q: [q.x, q.y, q.z, q.w] as [number, number, number, number],
            settle: 0,
            visible: !hidden,
        };
    }

    function frame(now: number) {
        last = now;

        const time = reduced ? 0 : now / 1000;

        dice.forEach((d) => d.handle.setPose(pose(d, now)));

        glowMaterial.opacity = 0.8 + Math.sin(time * 1.4) * 0.12;
        back.intensity = 90 + Math.sin(time * 1.1) * 8;

        ringMeshes.forEach((m, i) => {
            m.rotation.z = reduced ? 0 : time * 0.05 * (i % 2 ? -1 : 1);
        });

        if (!reduced) {
            for (let i = 0; i < EMBERS; i++) {
                emberPos[i * 3 + 1] += 0.004 * emberVel[i * 2] * 6;
                emberPos[i * 3] +=
                    Math.sin(time * 0.7 + emberVel[i * 2 + 1]) * 0.003;

                if (emberPos[i * 3 + 1] > 6.8) emberPos[i * 3 + 1] = -0.2;
            }

            emberGeometry.getAttribute('position').needsUpdate = true;
        }

        renderer.render(scene, camera);
    }

    let raf = 0;

    let active = true;

    let disposed = false;

    const busy = () => dice.some((d) => d.rolling);

    function loop(now: number) {
        raf = 0;

        if (disposed || !active) return;

        frame(now);

        if (!reduced || busy()) raf = requestAnimationFrame(loop);
    }

    function wake() {
        if (!raf && active && !disposed) raf = requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(() => {
        layout(host.clientWidth || 1, host.clientHeight || 1);
        wake();
        frame(performance.now());
    });

    build();
    layout(host.clientWidth || 1, host.clientHeight || 1);
    observer.observe(host);
    wake();

    return {
        setStyle(next) {
            style = next;
            build();
            layout(host.clientWidth || 1, host.clientHeight || 1);
            frame(performance.now());
        },
        roll() {
            const now = performance.now();

            dice.forEach((d, i) => {
                const { slot } = d;

                const value = rollDie(slot.sides, cryptoRandom) as number;

                slot.value = value;
                d.from = d.base.clone();
                d.base = faceBase(slot.sides, value, toCam);
                d.axis = new Vector3(
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5,
                    cryptoRandom() - 0.5
                ).normalize();
                d.turns =
                    (i % 2 ? 1 : -1) * (1 + Math.floor(cryptoRandom() * 2));
                d.rollAt = now + i * 45;
                d.rolling = !reduced;

                if (reduced) d.from.copy(d.base);
            });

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
            dice.forEach((d) => d.handle.dispose());
            dice = [];
            factory.dispose();
            stage.dispose();
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
