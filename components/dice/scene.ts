import {
    AmbientLight,
    BufferGeometry,
    CanvasTexture,
    DirectionalLight,
    Float32BufferAttribute,
    HemisphereLight,
    Mesh,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    ShadowMaterial,
    SRGBColorSpace,
    WebGLRenderer,
} from 'three';

import { atlasGrid, atlasKey, drawAtlas, faceLabel } from './atlas';
import {
    type Backend,
    createDiceEngine,
    type DiceEngine,
    type DieHandle,
} from './engine';
import { createImageCache } from './images';
import { createDieMaterial } from './materials';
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

const MAX_IDLE_ATLASES = 18;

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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    host.appendChild(renderer.domElement);

    const scene = new Scene();

    const camera = new PerspectiveCamera(40, 1, 0.1, 100);

    scene.add(new HemisphereLight(0xcdd6ff, 0x1a1428, 1.1));
    scene.add(new AmbientLight(0xffffff, 0.25));

    const sun = new DirectionalLight(0xfff1dc, 2.2);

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
        texture: CanvasTexture;
        redraw: (image: HTMLImageElement | null) => void;
        url: string | null;
    }

    const atlases = createRefPool<AtlasEntry>(
        (e) => e.texture.dispose(),
        MAX_IDLE_ATLASES
    );

    const images = createImageCache((url) => {
        atlases.forEach((entry) => {
            if (entry.url !== url) return;

            entry.redraw(images.get(url));
            entry.texture.needsUpdate = true;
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

                const canvas = document.createElement('canvas');

                const redraw = (image: HTMLImageElement | null) =>
                    drawAtlas(canvas, { sides, tens, units, style, image });

                redraw(url ? images.get(url) : null);

                const texture = new CanvasTexture(canvas);

                texture.colorSpace = SRGBColorSpace;
                texture.anisotropy = 4;

                return { texture, redraw, url };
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
                entry.texture,
                dropped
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
            images.dispose();
            shadowGeometry.dispose();
            shadowMaterial.dispose();
            renderer.forceContextLoss();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

export const createThreeDice = (host: HTMLElement): DiceEngine =>
    createDiceEngine(host, createBackend);
