import {
    ACESFilmicToneMapping,
    DirectionalLight,
    HemisphereLight,
    Mesh,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    ShadowMaterial,
    SRGBColorSpace,
    WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { faceLabel } from './atlas';
import { createDieFactory } from './die-factory';
import { type Backend, createDiceEngine, type DiceEngine } from './engine';

export { faceLabel };

function createBackend(host: HTMLElement): Backend {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.transmissionResolutionScale = 0.5;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(40, 1, 0.1, 100);

    const pmrem = new PMREMGenerator(renderer);

    const room = new RoomEnvironment();

    const envMap = pmrem.fromScene(room, 0.04).texture;

    room.dispose();
    pmrem.dispose();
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
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

const BATTLE_CELL_PX = 192;

export const createThreeDice = (host: HTMLElement): DiceEngine =>
    createDiceEngine(host, createBackend);
