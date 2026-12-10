import {
    ACESFilmicToneMapping,
    DirectionalLight,
    HemisphereLight,
    PerspectiveCamera,
    PMREMGenerator,
    Quaternion,
    Scene,
    SRGBColorSpace,
    Vector3,
    WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { createDieFactory } from './die-factory';
import { faceBase } from './face-pose';

import { styleKey } from '@/lib/utils/dice-style';
import type { DiceStyle } from '@/types/dice-style';

const SIZE = 192;

const IDLE_MS = 1500;

const cache = new Map<string, Promise<string>>();

let chain: Promise<unknown> = Promise.resolve();

let idleTimer = 0;

let unsupported = false;

let session: {
    render: (style: DiceStyle) => string;
    dispose: () => void;
} | null = null;

function createSession() {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = SRGBColorSpace;

    const scene = new Scene();

    const camera = new PerspectiveCamera(28, 1, 0.1, 50);

    camera.position.set(0, 0, 7);

    const pmrem = new PMREMGenerator(renderer);

    const room = new RoomEnvironment();

    const envMap = pmrem.fromScene(room, 0.04).texture;

    room.dispose();
    pmrem.dispose();
    scene.environment = envMap;
    scene.environmentIntensity = 0.6;
    scene.add(new HemisphereLight(0xffe2b0, 0x1a120a, 0.5));

    const key = new DirectionalLight(0xffd9a0, 2.2);

    key.position.set(-3, 4, 6);
    scene.add(key);

    const rim = new DirectionalLight(0xff9f4a, 1.2);

    rim.position.set(4, 2, -4);
    scene.add(rim);

    const factory = createDieFactory(scene, envMap, 4, () => 128, 0);

    const tilt = new Quaternion()
        .setFromAxisAngle(new Vector3(1, 0, 0), -0.42)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.5));

    return {
        render(style: DiceStyle) {
            const die = factory.createDie({
                sides: 20,
                value: 20,
                style,
                scale: 1.7,
            });

            const q = tilt.clone().multiply(faceBase(20, 20, new Vector3(0, 0, 1)));

            die.setPose({
                x: 0,
                y: 0,
                z: 0,
                q: [q.x, q.y, q.z, q.w],
                settle: 0,
                visible: true,
            });
            renderer.render(scene, camera);

            const url = renderer.domElement.toDataURL('image/png');

            die.dispose();

            return url;
        },
        dispose() {
            factory.dispose();
            envMap.dispose();
            renderer.forceContextLoss();
            renderer.dispose();
        },
    };
}

function scheduleRelease() {
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
        session?.dispose();
        session = null;
    }, IDLE_MS);
}

export function renderPresetD20(style: DiceStyle): Promise<string> {
    const key = styleKey(style);

    const hit = cache.get(key);

    if (hit) return hit;

    const job = chain.then(async () => {
        if (unsupported) throw new Error('webgl unavailable');

        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        window.clearTimeout(idleTimer);

        try {
            session ??= createSession();
        } catch (e) {
            unsupported = true;
            throw e;
        }

        const url = session.render(style);

        scheduleRelease();

        return url;
    });

    chain = job.catch(() => undefined);
    cache.set(key, job);
    job.catch(() => cache.delete(key));

    return job;
}
