import {
    DICE_IMAGE_OPACITY,
    DICE_PRESETS,
} from '@/lib/constants/media/dice-style';
import type {
    DiceFaceKey,
    DicePresetId,
    DiceStyle,
} from '@/types/media/dice-style';

export function applyPreset(id: DicePresetId): DiceStyle {
    const { faces, ink, material } = DICE_PRESETS[id];

    return {
        preset: id,
        faces: { ...faces },
        ink,
        material,
        imageUrl: null,
        imageOpacity: DICE_IMAGE_OPACITY.default,
    };
}

export function isStandardDiceStyle(style: DiceStyle): boolean {
    if (style.preset === null || style.imageUrl !== null) return false;

    const preset = DICE_PRESETS[style.preset];

    return (
        style.ink === preset.ink &&
        style.material === preset.material &&
        Object.entries(preset.faces).every(
            ([key, color]) => style.faces[key as DiceFaceKey] === color
        )
    );
}
