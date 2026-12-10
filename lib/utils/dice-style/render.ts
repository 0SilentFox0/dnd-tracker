import { CLASSIC_DICE_STYLE, DICE_FACE_KEYS } from '@/lib/constants/dice-style';
import { contrastRatio } from '@/lib/theme/contrast-text-color';
import type { DieSides } from '@/types/battle-actions';
import type { DiceMaterial, DiceStyle } from '@/types/dice-style';

export interface MaterialParams {
    kind: 'standard' | 'physical';
    roughness: number;
    metalness: number;
    transparent?: boolean;
    opacity?: number;
    clearcoat?: number;
    grain?: boolean;
}

const MATERIALS: Record<DiceMaterial, MaterialParams> = {
    plastic: { kind: 'standard', roughness: 0.38, metalness: 0.12 },
    metal: { kind: 'standard', roughness: 0.22, metalness: 0.85 },
    glass: {
        kind: 'physical',
        roughness: 0.05,
        metalness: 0,
        transparent: true,
        opacity: 0.78,
        clearcoat: 1,
    },
    stone: { kind: 'standard', roughness: 0.9, metalness: 0, grain: true },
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
