import {
    DirectionalLight,
    HemisphereLight,
    Mesh,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    ShadowMaterial,
} from 'three';

import { createDieFactory } from './die-factory';
import { type Backend, createDiceEngine, type DiceEngine } from './engine';
import { openDiceRenderer, roomEnvMap } from './renderer';

import { faceLabel } from '@/components/dice/atlas/atlas';

export { faceLabel };

function createBackend(host: HTMLElement): Backend {
    const { renderer, dispose: disposeRenderer } = openDiceRenderer({ exposure: 0.95, shadows: true });

    renderer.transmissionResolutionScale = 0.5;
    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(40, 1, 0.1, 100);

    const envMap = roomEnvMap(renderer);

    scene.environment = envMap;
    scene.environmentIntensity = 0.55;

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    scene.add(new HemisphereLight(0xffe2b0, 0x1a120a, 0.2));

    const rim = new DirectionalLight(0xff9f4a, 1.6);

    rim.position.set(5, 4, -7);
    scene.add(rim);

    const sun = new DirectionalLight(0xffd9a0, 1.8);

    sun.position.set(-4, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 4;
    scene.add(sun);

    const shadowGeometry = new PlaneGeometry(80, 80);

    const shadowMaterial = new ShadowMaterial({ opacity: 0.55 });

    const shadowPlane = new Mesh(shadowGeometry, shadowMaterial);

    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const factory = createDieFactory(scene, envMap, maxAnisotropy, () => BATTLE_CELL_PX);

    return {
        resize(width, height, rig) {
            renderer.setSize(width, height, false);
            camera.aspect = rig.aspect;
            camera.position.set(...rig.pos);
            camera.lookAt(...rig.target);
            camera.updateProjectionMatrix();

            const span = rig.halfW + 4;

            sun.shadow.camera.left = -span;
            sun.shadow.camera.right = span;
            sun.shadow.camera.top = span;
            sun.shadow.camera.bottom = -span;
            sun.shadow.camera.updateProjectionMatrix();
        },
        createDie: (die) => factory.createDie(die),
        preload: (urls) => factory.preload(urls),
        render: () => renderer.render(scene, camera),
        dispose() {
            factory.dispose();
            envMap.dispose();
            shadowGeometry.dispose();
            shadowMaterial.dispose();
            disposeRenderer();
        },
    };
}

const BATTLE_CELL_PX = 192;

export const createThreeDice = (host: HTMLElement): DiceEngine =>
    createDiceEngine(host, createBackend);
