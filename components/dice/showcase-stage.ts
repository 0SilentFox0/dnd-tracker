import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CircleGeometry,
    CylinderGeometry,
    DirectionalLight,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    PMREMGenerator,
    PointLight,
    Points,
    PointsMaterial,
    RingGeometry,
    type Scene,
    type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import {
    flagstoneTexture,
    radialTexture,
    stoneTextures,
} from './showcase-textures';

import { mulberry32 } from '@/lib/utils/common/rng';

const EMBERS = 80;

/** Returns the light that flickers behind the dice. */
function addLights(scene: Scene) {
    scene.add(new HemisphereLight(0xffd9a0, 0x1a120a, 0.35));

    const key = new DirectionalLight(0xffd9a0, 2.1);

    key.position.set(-3, 11, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0004;
    scene.add(key);

    const back = new PointLight(0xffa83c, 90, 22, 2);

    back.position.set(0, 4.2, -3.2);
    scene.add(back);

    const kick = new PointLight(0xffc77a, 28, 16, 2);

    kick.position.set(0, 1.2, 4.5);
    scene.add(kick);

    return back;
}

function addStonework(scene: Scene) {
    const stone = stoneTextures();

    const stoneMaterial = new MeshStandardMaterial({
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 3,
        color: 0x9a948c,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.12,
    });

    const platform: Mesh[] = [];

    const steps: [number, number, number][] = [
        [5.0, 0.22, -0.1],
        [4.4, 0.3, 0.15],
    ];

    for (const [radius, height, top] of steps) {
        const mesh = new Mesh(
            new CylinderGeometry(radius * 0.98, radius, height, 72),
            stoneMaterial
        );

        mesh.position.y = top - height / 2;
        mesh.receiveShadow = true;
        scene.add(mesh);
        platform.push(mesh);
    }

    const floor = flagstoneTexture();

    const floorMaterial = new MeshStandardMaterial({
        map: floor,
        transparent: true,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.05,
        depthWrite: false,
    });

    const floorGeometry = new PlaneGeometry(26, 26);

    const floorMesh = new Mesh(floorGeometry, floorMaterial);

    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.3;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    return {
        dispose() {
            [stone.map, stone.bumpMap, floor].forEach((t) => t.dispose());
            [stoneMaterial, floorMaterial].forEach((m) => m.dispose());
            floorGeometry.dispose();
            platform.forEach((m) => m.geometry.dispose());
        },
    };
}

/** The ring that turns and the glow that breathes under the dice. */
function addRuneCircle(scene: Scene) {
    const runeMaterial = new MeshBasicMaterial({
        color: 0xe0b659,
        transparent: true,
        opacity: 0.7,
        blending: AdditiveBlending,
        depthWrite: false,
    });

    const rings = [new RingGeometry(4.28, 4.34, 96)];

    const ringMeshes = rings.map((g) => {
        const m = new Mesh(g, runeMaterial);

        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.157;
        scene.add(m);

        return m;
    });

    const glowTexture = radialTexture([
        [0, 'rgba(255,196,110,0.55)'],
        [0.45, 'rgba(255,160,60,0.2)'],
        [1, 'rgba(255,140,40,0)'],
    ]);

    const glowMaterial = new MeshBasicMaterial({
        map: glowTexture,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
    });

    const glowGeometry = new CircleGeometry(3.9, 48);

    const glow = new Mesh(glowGeometry, glowMaterial);

    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.17;
    scene.add(glow);

    return {
        ringMeshes,
        glowMaterial,
        dispose() {
            glowTexture.dispose();
            [runeMaterial, glowMaterial].forEach((m) => m.dispose());
            [...rings, glowGeometry].forEach((g) => g.dispose());
        },
    };
}

function addEmbers(scene: Scene) {
    const emberPos = new Float32Array(EMBERS * 3);

    const emberVel = new Float32Array(EMBERS * 2);

    const rand = mulberry32(5);

    for (let i = 0; i < EMBERS; i++) {
        emberPos[i * 3] = (rand() - 0.5) * 17;
        emberPos[i * 3 + 1] = rand() * 6.5;
        emberPos[i * 3 + 2] = -3 + rand() * 5;
        emberVel[i * 2] = 0.12 + rand() * 0.38;
        emberVel[i * 2 + 1] = rand() * Math.PI * 2;
    }

    const emberGeometry = new BufferGeometry();

    emberGeometry.setAttribute('position', new BufferAttribute(emberPos, 3));

    const emberTexture = radialTexture([
        [0, 'rgba(255,225,150,1)'],
        [0.35, 'rgba(255,180,70,0.6)'],
        [1, 'rgba(255,140,30,0)'],
    ]);

    const emberMaterial = new PointsMaterial({
        map: emberTexture,
        color: 0xffc65a,
        size: 0.22,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: 0.85,
    });

    const embers = new Points(emberGeometry, emberMaterial);

    embers.frustumCulled = false;
    scene.add(embers);

    return {
        rise(time: number) {
            for (let i = 0; i < EMBERS; i++) {
                emberPos[i * 3 + 1] += 0.004 * emberVel[i * 2] * 6;
                emberPos[i * 3] +=
                    Math.sin(time * 0.7 + emberVel[i * 2 + 1]) * 0.003;

                if (emberPos[i * 3 + 1] > 6.8) emberPos[i * 3 + 1] = -0.2;
            }

            emberGeometry.getAttribute('position').needsUpdate = true;
        },
        dispose() {
            emberTexture.dispose();
            emberMaterial.dispose();
            emberGeometry.dispose();
        },
    };
}

export function buildStage(scene: Scene, renderer: WebGLRenderer) {
    const pmrem = new PMREMGenerator(renderer);

    const room = new RoomEnvironment();

    const envMap = pmrem.fromScene(room, 0.04).texture;

    room.dispose();
    pmrem.dispose();
    scene.environment = envMap;
    scene.environmentIntensity = 0.5;

    const back = addLights(scene);

    const stonework = addStonework(scene);

    const runes = addRuneCircle(scene);

    const embers = addEmbers(scene);

    return {
        envMap,
        /** `null` = the still picture of reduced motion */
        animate(seconds: number | null) {
            const time = seconds ?? 0;

            runes.glowMaterial.opacity = 0.8 + Math.sin(time * 1.4) * 0.12;
            back.intensity = 90 + Math.sin(time * 1.1) * 8;

            runes.ringMeshes.forEach((m, i) => {
                m.rotation.z = time * 0.05 * (i % 2 ? -1 : 1);
            });

            if (seconds !== null) embers.rise(time);
        },
        dispose() {
            stonework.dispose();
            runes.dispose();
            embers.dispose();
            envMap.dispose();
        },
    };
}
