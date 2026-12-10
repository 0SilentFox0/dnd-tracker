import {
    ACESFilmicToneMapping,
    BufferGeometry,
    CanvasTexture,
    DirectionalLight,
    Float32BufferAttribute,
    HemisphereLight,
    Mesh,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    ShadowMaterial,
    SRGBColorSpace,
    type Texture,
    WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import {
    type AtlasCanvases,
    atlasGrid,
    atlasKey,
    createAtlasCanvases,
    drawAtlas,
    faceLabel,
} from './atlas';
import {
    type Backend,
    createDiceEngine,
    type DiceEngine,
    type DieHandle,
} from './engine';
import { createImageCache } from './images';
import { createDieMaterial, type DieTextures } from './materials';
import { createRefPool } from './ref-pool';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import {
    cross,
    DIE_RADIUS,
    dot,
    getPolyhedron,
    len,
    sub,
} from '@/lib/utils/battle/fx/dice';
import type { DieSides } from '@/types/battle-actions';

export { faceLabel };

const MAX_IDLE_ATLASES = 8;

function buildMeshData(sides: DieSides, markValue: number) {
    const poly = getPolyhedron(sides);

    const { cols, rows } = atlasGrid(poly.faces.length);

    const position: number[] = [];

    const normal: number[] = [];

    const uv: number[] = [];

    const mark: number[] = [];

    for (const face of poly.faces) {
        const right = cross(face.up, face.normal);

        const radius = Math.max(
            ...face.loop.map((m) => len(sub(poly.vertices[m], face.center)))
        );

        const u0 = (((face.value - 1) % cols) + 0.5) / cols;

        const v0 = 1 - (Math.floor((face.value - 1) / cols) + 0.5) / rows;

        const push = (m: number) => {
            const p = poly.vertices[m];

            const d = sub(p, face.center);

            position.push(
                p[0] * DIE_RADIUS,
                p[1] * DIE_RADIUS,
                p[2] * DIE_RADIUS
            );
            normal.push(...face.normal);
            uv.push(
                u0 + ((dot(d, right) / (2 * radius)) * 0.92) / cols,
                v0 + ((dot(d, face.up) / (2 * radius)) * 0.92) / rows
            );
            mark.push(face.value === markValue ? 1 : 0);
        };

        for (let i = 1; i < face.loop.length - 1; i++) {
            push(face.loop[0]);
            push(face.loop[i]);
            push(face.loop[i + 1]);
        }
    }

    return { position, normal, uv, mark };
}

function createBackend(host: HTMLElement): Backend {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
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

    interface AtlasEntry {
        textures: DieTextures;
        redraw: (image: HTMLImageElement | null) => void;
        url: string | null;
    }

    const freeTextures = (e: AtlasEntry) =>
        [e.textures.map, e.textures.bump, e.textures.rough, e.textures.emissive]
            .filter((t): t is Texture => !!t)
            .forEach((t) => t.dispose());

    const atlases = createRefPool<AtlasEntry>(freeTextures, MAX_IDLE_ATLASES);

    const images = createImageCache((url) => {
        atlases.forEach((entry) => {
            if (entry.url !== url) return;

            entry.redraw(images.get(url));
            [
                entry.textures.map,
                entry.textures.bump,
                entry.textures.rough,
                entry.textures.emissive,
            ].forEach((t) => {
                if (t) t.needsUpdate = true;
            });
        });
    });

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
        createDie({
            sides,
            value,
            dropped = false,
            tens = false,
            units = false,
            style = CLASSIC_DICE_STYLE,
        }): DieHandle {
            const key = atlasKey(sides, tens, units, style);

            const entry = atlases.acquire(key, () => {
                const url = style.imageUrl;

                if (url) images.preload(url);

                const canvases: AtlasCanvases = createAtlasCanvases(style);

                const redraw = (image: HTMLImageElement | null) =>
                    drawAtlas(canvases, { sides, tens, units, style, image });

                redraw(url ? images.get(url) : null);

                const make = (
                    canvas: HTMLCanvasElement | null,
                    srgb: boolean
                ) => {
                    if (!canvas) return null;

                    const texture = new CanvasTexture(canvas);

                    if (srgb) texture.colorSpace = SRGBColorSpace;

                    texture.anisotropy = maxAnisotropy;

                    return texture;
                };

                const map = make(canvases.albedo, true) as CanvasTexture;

                return {
                    textures: {
                        map,
                        bump: make(canvases.bump, false),
                        rough: make(canvases.rough, false),
                        emissive: make(canvases.emissive, true),
                    },
                    redraw,
                    url,
                };
            });

            const data = buildMeshData(sides, value);

            const geometry = new BufferGeometry();

            geometry.setAttribute(
                'position',
                new Float32BufferAttribute(data.position, 3)
            );
            geometry.setAttribute(
                'normal',
                new Float32BufferAttribute(data.normal, 3)
            );
            geometry.setAttribute('uv', new Float32BufferAttribute(data.uv, 2));
            geometry.setAttribute(
                'faceMark',
                new Float32BufferAttribute(data.mark, 1)
            );

            const { material, settle } = createDieMaterial(
                style,
                sides,
                entry.textures,
                dropped,
                envMap
            );

            const mesh = new Mesh(geometry, material);

            mesh.castShadow = true;
            mesh.visible = false;
            scene.add(mesh);

            return {
                setPose(p) {
                    mesh.visible = p.visible;
                    mesh.position.set(p.x, p.y, p.z);
                    mesh.quaternion.set(...p.q);
                    settle.value = p.settle;
                },
                dispose() {
                    scene.remove(mesh);
                    geometry.dispose();
                    material.dispose();
                    atlases.release(key);
                },
            };
        },
        preload(urls) {
            urls.forEach((u) => images.preload(u));
        },
        render: () => renderer.render(scene, camera),
        dispose() {
            atlases.clear();
            envMap.dispose();
            images.dispose();
            shadowGeometry.dispose();
            shadowMaterial.dispose();
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

export const createThreeDice = (host: HTMLElement, fill = false): DiceEngine =>
    createDiceEngine(host, createBackend, fill);
