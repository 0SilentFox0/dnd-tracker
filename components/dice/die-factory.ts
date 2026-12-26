import {
    BufferGeometry,
    CanvasTexture,
    Float32BufferAttribute,
    Mesh,
    type Scene,
    SRGBColorSpace,
    type Texture,
} from 'three';

import type { DieHandle } from './engine';
import { createImageCache } from './images';
import { createDieMaterial, type DieTextures } from './materials';
import { createRefPool } from './ref-pool';

import {
    type AtlasCanvases,
    atlasGrid,
    atlasKey,
    createAtlasCanvases,
    drawAtlas,
} from '@/components/dice/atlas/atlas';
import { CELL_PX } from '@/components/dice/atlas/layers';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import {
    cross,
    DIE_RADIUS,
    dot,
    getPolyhedron,
    len,
    sub,
} from '@/lib/utils/battle/fx/dice';
import type { DieSides } from '@/types/battle/actions';
import type { DiceStyle } from '@/types/media/dice-style';

const MAX_IDLE_ATLASES = 8;

export function buildMeshData(sides: DieSides, markValue: number) {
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

interface AtlasEntry {
    textures: DieTextures;
    redraw: (image: HTMLImageElement | null) => void;
    url: string | null;
}

const freeTextures = (e: AtlasEntry) =>
    [e.textures.map, e.textures.bump, e.textures.rough, e.textures.emissive]
        .filter((t): t is Texture => !!t)
        .forEach((t) => t.dispose());

export interface DieSpec {
    sides: DieSides;
    value: number;
    dropped?: boolean;
    tens?: boolean;
    units?: boolean;
    style?: DiceStyle;
    scale?: number;
}

export function createDieFactory(
    scene: Scene,
    envMap: Texture,
    maxAnisotropy: number,
    cellFor: (sides: DieSides) => number = () => CELL_PX,
    maxIdle = MAX_IDLE_ATLASES,
    onTexturesChanged?: () => void
) {
    const atlases = createRefPool<AtlasEntry>(freeTextures, maxIdle);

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
        onTexturesChanged?.();
    });

    return {
        createDie({
            sides,
            value,
            dropped = false,
            tens = false,
            units = false,
            style = CLASSIC_DICE_STYLE,
            scale = 1,
        }: DieSpec): DieHandle {
            const key = atlasKey(sides, tens, units, style);

            const entry = atlases.acquire(key, () => {
                const url = style.imageUrl;

                if (url) images.preload(url);

                const canvases: AtlasCanvases = createAtlasCanvases(style);

                const redraw = (image: HTMLImageElement | null) =>
                    drawAtlas(canvases, {
                        sides,
                        tens,
                        units,
                        style,
                        image,
                        cellPx: cellFor(sides),
                    });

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
            mesh.scale.setScalar(scale);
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
        preload(urls: string[]) {
            urls.forEach((u) => images.preload(u));
        },
        dispose() {
            atlases.clear();
            images.dispose();
        },
    };
}
