import { CLASSIC_DICE_STYLE, DICE_FACE_KEYS } from '@/lib/constants/dice-style';
import { contrastRatio } from '@/lib/theme/contrast-text-color';
import type { DieSides } from '@/types/battle-actions';
import type { DiceMaterial, DiceStyle } from '@/types/dice-style';

export interface MaterialParams {
    kind: 'standard' | 'physical';
    roughness: number;
    metalness: number;
    envMapIntensity: number;
    bumpScale: number;
    transparent?: boolean;
    opacity?: number;
    clearcoat?: number;
    transmission?: number;
    thickness?: number;
    ior?: number;
    grain?: boolean;
    roughnessMap?: boolean;
}

const MATERIALS: Record<DiceMaterial, MaterialParams> = {
    plastic: {
        kind: 'physical',
        roughness: 0.38,
        metalness: 0.12,
        envMapIntensity: 0.55,
        bumpScale: 0.2,
        clearcoat: 0.3,
    },
    metal: {
        kind: 'standard',
        roughness: 0.42,
        metalness: 0.95,
        envMapIntensity: 1.05,
        bumpScale: 1.2,
        roughnessMap: true,
    },
    glass: {
        kind: 'physical',
        roughness: 0.05,
        metalness: 0,
        envMapIntensity: 0.9,
        bumpScale: 0.3,
        transparent: true,
        opacity: 0.78,
        clearcoat: 1,
        transmission: 0.6,
        thickness: 0.6,
        ior: 1.5,
    },
    stone: {
        kind: 'standard',
        roughness: 0.92,
        metalness: 0,
        envMapIntensity: 0.4,
        bumpScale: 2.2,
        grain: true,
    },
};

export const materialParams = (material: DiceMaterial): MaterialParams =>
    MATERIALS[material];

export const faceColor = (style: DiceStyle, sides: DieSides): string =>
    style.faces[String(sides) as keyof DiceStyle['faces']];

export function styleKey(style: DiceStyle): string {
    return [
        ...DICE_FACE_KEYS.map((k) => style.faces[k].toLowerCase()),
        style.ink.toLowerCase(),
        style.material,
        style.imageUrl ?? '',
        style.imageOpacity,
    ].join('|');
}

const isClassicLook = (style: DiceStyle) =>
    style.material === CLASSIC_DICE_STYLE.material &&
    style.ink.toLowerCase() === CLASSIC_DICE_STYLE.ink &&
    DICE_FACE_KEYS.every(
        (k) =>
            style.faces[k].toLowerCase() === CLASSIC_DICE_STYLE.faces[k]
    );

export function needsOutline(style: DiceStyle, sides: DieSides): boolean {
    if (style.imageUrl) return true;

    if (isClassicLook(style)) return false;

    return contrastRatio(style.ink, faceColor(style, sides)) < 4.5;
}
