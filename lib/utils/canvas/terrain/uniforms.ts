import { getMaterial } from '@/lib/constants/terrain';
import { hexToRgb } from '@/lib/utils/terrain/color';
import { materialSlot } from '@/lib/utils/terrain/scene';
import type { TerrainScene } from '@/types/maps/terrain';

export const EDGE_CODE = { none: 0, soft: 1, coast: 2, rock: 3 } as const;

/** What the shader lays over a texture by itself. */
const DEFAULT_WASH = { color: 0.3, ink: 0 };

export interface LayerUniform {
    materialId: string;
    maskUnit: number;
    channel: number;
    textureKey: string;
    palette: Float32Array;
    edge: 0 | 1 | 2 | 3;
    shadow: number;
    wash: number;
    z: number;
}

export interface LayerUniforms {
    base: Omit<LayerUniform, 'maskUnit' | 'channel'>;
    layers: LayerUniform[];
}

function paletteOf(colors: readonly string[]): Float32Array {
    const out = new Float32Array(9);

    colors.slice(0, 3).forEach((hex, i) => {
        const [r, g, b] = hexToRgb(hex);

        out[i * 3] = r / 255;
        out[i * 3 + 1] = g / 255;
        out[i * 3 + 2] = b / 255;
    });

    return out;
}

/** The look of a material as the shaders take it. */
export function lookUniform(id: string, style: TerrainScene['style'], z: number) {
    const look = getMaterial(id).look[style];

    return {
        materialId: id,
        textureKey: look.texture,
        palette: paletteOf(look.palette),
        edge: EDGE_CODE[look.edge],
        shadow: look.shadow ?? 0,
        wash: look.wash ?? DEFAULT_WASH[style],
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
