import { getMaterial } from '@/lib/constants/terrain';
import { materialSlot } from '@/lib/utils/terrain/scene';
import type { TerrainScene } from '@/types/terrain';

export const EDGE_CODE = { none: 0, soft: 1, coast: 2, rock: 3 } as const;

export interface LayerUniform {
    materialId: string;
    maskUnit: number;
    channel: number;
    textureKey: string;
    palette: Float32Array;
    edge: 0 | 1 | 2 | 3;
    shadow: number;
    z: number;
}

export interface LayerUniforms {
    base: Omit<LayerUniform, 'maskUnit' | 'channel'>;
    layers: LayerUniform[];
}

function paletteOf(colors: readonly string[]): Float32Array {
    const out = new Float32Array(9);

    colors.slice(0, 3).forEach((hex, i) => {
        const n = parseInt(hex.replace('#', ''), 16);

        out[i * 3] = ((n >> 16) & 255) / 255;
        out[i * 3 + 1] = ((n >> 8) & 255) / 255;
        out[i * 3 + 2] = (n & 255) / 255;
    });

    return out;
}

function lookUniform(id: string, style: TerrainScene['style'], z: number) {
    const look = getMaterial(id).look[style];

    return {
        materialId: id,
        textureKey: look.texture,
        palette: paletteOf(look.palette),
        edge: EDGE_CODE[look.edge],
        shadow: look.shadow ?? 0,
        z,
    };
}

// Layers do not depend on saved mask URLs: the renderer skips layers whose mask texture is missing.
export function buildLayerUniforms(scene: TerrainScene): LayerUniforms {
    const base = lookUniform(scene.base, scene.style, 0);

    const layers: LayerUniform[] = [];

    scene.materials.forEach((id, index) => {
        const slot = materialSlot(index);

        layers.push({
            ...lookUniform(id, scene.style, index + 1),
            maskUnit: slot.mask,
            channel: slot.channel,
        });
    });

    return { base, layers };
}
